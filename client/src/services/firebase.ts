import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import { auditOffer, computeRedemptionProfit } from '../../../shared/profitEngine.js';
import type {
  BusinessProfile,
  Campaign,
  DataMode,
  OptimizationReport,
  PromoContent,
  Redemption,
  WorkspaceSnapshot,
} from '../../../shared/types.js';
import {
  localDemoRepository,
  type BusinessProfileDraft,
  type CreateCampaignDraft,
  type LogRedemptionDraft,
  type WorkspaceRepository,
} from './repository.js';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId
);

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

function ensureFirebase(): { auth: Auth; db: Firestore } | null {
  if (!isFirebaseConfigured) return null;
  if (!cachedApp) {
    cachedApp = initializeApp(firebaseConfig);
    cachedAuth = getAuth(cachedApp);
    cachedDb = getFirestore(cachedApp);
  }
  return { auth: cachedAuth!, db: cachedDb! };
}

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  const fb = ensureFirebase();
  if (!fb) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(fb.auth, callback);
}

export async function signInWithGoogleLive(): Promise<User | null> {
  const fb = ensureFirebase();
  if (!fb) return null;
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(fb.auth, provider);
  return cred.user;
}

export async function signOutLive(): Promise<void> {
  const fb = ensureFirebase();
  if (!fb) return;
  await signOut(fb.auth);
}

export class FirebaseLiveRepository implements WorkspaceRepository {
  readonly mode: DataMode = 'live';
  private readonly uid: string;
  private readonly db: Firestore;
  private readonly businessId = 'primary';

  constructor(uid: string) {
    const fb = ensureFirebase();
    if (!fb) {
      throw new Error('Firebase is not configured in environment.');
    }
    this.uid = uid;
    this.db = fb.db;
  }

  private businessDocRef() {
    return doc(this.db, 'users', this.uid, 'businesses', this.businessId);
  }

  private campaignsColRef() {
    return collection(this.db, 'users', this.uid, 'businesses', this.businessId, 'campaigns');
  }

  private redemptionsColRef() {
    return collection(this.db, 'users', this.uid, 'businesses', this.businessId, 'redemptions');
  }

  async loadWorkspace(): Promise<WorkspaceSnapshot> {
    const bizSnap = await getDoc(this.businessDocRef());
    if (!bizSnap.exists()) {
      const demoBase = await localDemoRepository.loadWorkspace();
      const seededBiz: BusinessProfile = {
        ...demoBase.business,
        id: this.businessId,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(this.businessDocRef(), seededBiz);
      return {
        dataMode: 'live',
        business: seededBiz,
        campaigns: [],
        redemptions: [],
      };
    }

    const business = bizSnap.data() as BusinessProfile;
    const campSnaps = await getDocs(query(this.campaignsColRef(), orderBy('createdAt', 'desc')));
    const redSnaps = await getDocs(query(this.redemptionsColRef(), orderBy('recordedAt', 'desc')));

    return {
      dataMode: 'live',
      business,
      campaigns: campSnaps.docs.map((d) => d.data() as Campaign),
      redemptions: redSnaps.docs.map((d) => d.data() as Redemption),
    };
  }

  async saveBusiness(profile: BusinessProfileDraft): Promise<BusinessProfile> {
    const saved: BusinessProfile = {
      ...profile,
      id: this.businessId,
      updatedAt: new Date().toISOString(),
    };
    await setDoc(this.businessDocRef(), saved);
    return saved;
  }

  async createCampaign(draft: CreateCampaignDraft): Promise<Campaign> {
    const now = new Date().toISOString();
    const id = `camp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const bizSnap = await getDoc(this.businessDocRef());
    const biz = bizSnap.data() as BusinessProfile | undefined;
    const targetProduct =
      biz?.products.find((p) => p.id === draft.offer.targetProductId) ?? biz?.products[0];
    const reaudited = targetProduct ? auditOffer(draft.offer, targetProduct, draft.adSpend) : draft.offer;

    const campaign: Campaign = {
      ...draft,
      id,
      offer: reaudited,
      latestOptimization: null,
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(doc(this.campaignsColRef(), id), campaign);
    return campaign;
  }

  async updateCampaign(
    campaignId: string,
    patch: Partial<{
      status: Campaign['status'];
      adSpend: number;
      reportedReach: number | null;
      latestOptimization: OptimizationReport | null;
      promoContent: PromoContent;
    }>
  ): Promise<Campaign> {
    const ref = doc(this.campaignsColRef(), campaignId);
    const updatedAt = new Date().toISOString();
    await updateDoc(ref, { ...patch, updatedAt });
    const snap = await getDoc(ref);
    return snap.data() as Campaign;
  }

  async logRedemption(draft: LogRedemptionDraft): Promise<Redemption> {
    const [bizSnap, campSnap] = await Promise.all([
      getDoc(this.businessDocRef()),
      getDoc(doc(this.campaignsColRef(), draft.campaignId)),
    ]);
    const biz = bizSnap.data() as BusinessProfile;
    const camp = campSnap.data() as Campaign;
    const math = computeRedemptionProfit(draft.orderValue, camp, biz.products);

    const id = `red-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const redemption: Redemption = {
      id,
      campaignId: camp.id,
      couponCode: camp.offer.couponCode,
      orderValue: draft.orderValue,
      discountAmount: math.discountAmount,
      estimatedUnitCost: math.estimatedUnitCost,
      netProfitContribution: math.netProfitContribution,
      channel: draft.channel,
      note: draft.note?.trim() || '',
      recordedAt: new Date().toISOString(),
    };
    await setDoc(doc(this.redemptionsColRef(), id), redemption);
    return redemption;
  }

  async resetDemo(): Promise<WorkspaceSnapshot> {
    return this.loadWorkspace();
  }
}
