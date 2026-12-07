import { formatMoney } from '../../../shared/profitEngine.js';
import type { CampaignLedgerSummary, CurrencyCode } from '../../../shared/types.js';

interface ProfitLedgerChartProps {
  summary: CampaignLedgerSummary;
  adSpend: number;
  currency: CurrencyCode;
}

export function ProfitLedgerChart({ summary, adSpend, currency }: ProfitLedgerChartProps) {
  const rows = [
    {
      label: 'Gross Revenue',
      amount: summary.grossRevenue,
      color: '#1B4D3E',
    },
    {
      label: 'Est. Unit Cost',
      amount: summary.totalEstimatedUnitCost,
      color: '#78716C',
    },
    {
      label: 'Discount Cost',
      amount: summary.totalDiscountCost,
      color: '#B8502A',
    },
    {
      label: 'Promo Spend',
      amount: adSpend,
      color: '#9A5B13',
    },
    {
      label: 'Net Profit',
      amount: summary.netProfitAfterSpend,
      color: summary.netProfitAfterSpend >= 0 ? '#1E6B4B' : '#A62C2B',
    },
  ];

  const maxAbs = Math.max(1, ...rows.map((r) => Math.abs(r.amount)));
  const svgWidth = 560;
  const rowHeight = 38;
  const labelWidth = 128;
  const valueWidth = 104;
  const barAreaWidth = svgWidth - labelWidth - valueWidth - 16;
  const svgHeight = rows.length * rowHeight + 12;

  return (
    <div className="ledger-card p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold">
            Revenue vs. Cost &amp; Net Profit Breakdown
          </h3>
          <p className="text-xs" style={{ color: 'var(--mm-ink-secondary)' }}>
            Computed strictly from logged coupon redemptions and catalog unit costs.
          </p>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto min-w-[340px]"
          role="img"
          aria-label={`Financial ledger breakdown: Gross Revenue ${formatMoney(summary.grossRevenue, currency)}, Discount Cost ${formatMoney(summary.totalDiscountCost, currency)}, Net Profit ${formatMoney(summary.netProfitAfterSpend, currency)}`}
        >
          <title>Campaign Revenue, Cost, and Net Profit Chart</title>
          <desc>
            Horizontal bar breakdown showing gross revenue, estimated unit cost, discount cost, promo spend, and resulting net profit.
          </desc>
          {rows.map((row, idx) => {
            const y = idx * rowHeight + 8;
            const barLen = Math.max(4, (Math.abs(row.amount) / maxAbs) * barAreaWidth);
            return (
              <g key={row.label} transform={`translate(0, ${y})`}>
                <text
                  x={0}
                  y={18}
                  fill="#1C1917"
                  fontSize="12"
                  fontWeight="600"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {row.label}
                </text>
                <rect
                  x={labelWidth}
                  y={5}
                  width={barAreaWidth}
                  height={18}
                  rx={5}
                  fill="#F2EDE4"
                />
                <rect
                  x={labelWidth}
                  y={5}
                  width={row.amount === 0 ? 4 : barLen}
                  height={18}
                  rx={5}
                  fill={row.color}
                />
                <text
                  x={svgWidth - 4}
                  y={18}
                  textAnchor="end"
                  fill={row.amount < 0 ? '#A62C2B' : '#1C1917'}
                  fontSize="12"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {formatMoney(row.amount, currency)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Screen-reader & tabular summary parity */}
      <div className="overflow-x-auto border-t pt-3" style={{ borderColor: 'var(--mm-border)' }}>
        <table className="w-full text-xs text-left">
          <caption className="sr-only">Campaign financial totals</caption>
          <thead>
            <tr style={{ color: 'var(--mm-ink-secondary)' }}>
              <th scope="col" className="pb-1.5 font-semibold">Channel</th>
              <th scope="col" className="pb-1.5 font-semibold text-right">Orders</th>
              <th scope="col" className="pb-1.5 font-semibold text-right">Gross Revenue</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--mm-border)' }}>
            {(Object.keys(summary.channelBreakdown) as Array<keyof typeof summary.channelBreakdown>).map(
              (channel) => {
                const entry = summary.channelBreakdown[channel];
                return (
                  <tr key={channel}>
                    <td className="py-1.5 font-medium">{channel}</td>
                    <td className="py-1.5 text-right font-mono-tabular">{entry.count}</td>
                    <td className="py-1.5 text-right font-mono-tabular">
                      {formatMoney(entry.revenue, currency)}
                    </td>
                  </tr>
                );
              }
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
