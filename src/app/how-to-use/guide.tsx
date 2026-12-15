import {
  ArrowLeftRightIcon,
  ChartColumnIcon,
  ClockIcon,
  CoinsIcon,
  KeyboardIcon,
  ListIcon,
  PercentIcon,
  ScaleIcon,
  SettingsIcon,
  TagIcon,
  TagsIcon,
  Trash2Icon,
  TriangleAlertIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Swatch } from "@/components/ui/swatch";
import { fmtAmount, fmtDateShort } from "@/app/tracker/lib/format";
import { SAVINGS_COLOR, seriesColor } from "@/app/tracker/lib/series-colors";

const HATCH =
  "repeating-linear-gradient(-45deg,transparent,transparent 3px,rgba(255,255,255,.18) 3px,rgba(255,255,255,.18) 6px)";

const LOCKED_HATCH =
  "repeating-linear-gradient(-45deg,transparent 0 3px,currentColor 3px 6px)";

// Fixed, because the guide renders as both a server and a client component and
// a local midnight would be a different instant in each.
const EXAMPLE_DATE = new Date(Date.UTC(2026, 0, 12));

const GROCERIES = seriesColor(2);
const RENT = seriesColor(0);

function Section(args: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  const { icon: Icon, title, children } = args;
  return (
    // From lg up the heading takes its own column so the prose stays capped
    // inside the app's full-width container.
    <section className="border-border grid gap-x-8 gap-y-3 border-t pt-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="flex items-start gap-2">
        <Icon aria-hidden className="text-primary mt-0.5 size-4 shrink-0" />
        <h2 className="text-base font-semibold">{title}</h2>
      </div>
      <div className="text-muted-foreground max-w-2xl space-y-3 text-sm">
        {children}
      </div>
    </section>
  );
}

function Figure(args: { children: React.ReactNode; caption?: string }) {
  return (
    <figure className="my-4 last:mb-0">
      <div className="border-border bg-muted/20 rounded-lg border p-4">
        {args.children}
      </div>
      {args.caption ? (
        <figcaption className="text-muted-foreground mt-2 text-xs">
          {args.caption}
        </figcaption>
      ) : null}
    </figure>
  );
}

// A transaction exactly as the tracker renders it: the meta line names the
// wallet and fund it picked, matching TransactionEventCard.
function ExampleTransaction() {
  return (
    <Card size="sm" className="min-h-11 gap-1 py-1.5">
      <div className="px-3">
        <div className="text-muted-foreground min-w-0 truncate text-xs">
          <span className="tabular-nums">
            {fmtDateShort(EXAMPLE_DATE)} · Checking · Groceries
          </span>
        </div>
        <div className="mt-0.5 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <TagIcon
              aria-hidden
              className="text-muted-foreground mt-[2px] size-3.5 shrink-0 opacity-65"
            />
            <div className="min-w-0 truncate text-sm font-medium">
              Market run
            </div>
          </div>
          <div className="text-destructive shrink-0 text-sm whitespace-nowrap tabular-nums">
            {fmtAmount(-42.18)}
          </div>
        </div>
      </div>
    </Card>
  );
}

// The icons a transaction card can carry, with what each one means.
function CardIconLegend() {
  const rows: Array<{ icon: LucideIcon; label: string; meaning: string }> = [
    {
      icon: TagIcon,
      label: "Single line",
      meaning: "one wallet, one fund, one amount",
    },
    {
      icon: TagsIcon,
      label: "Several lines",
      meaning: "split across more than one line",
    },
    {
      icon: CoinsIcon,
      label: "Income",
      meaning: "money in, divided by your income shares",
    },
    {
      icon: ArrowLeftRightIcon,
      label: "Move",
      meaning: "money moved between wallets or funds",
    },
  ];

  return (
    <div className="space-y-2">
      {rows.map((row) => (
        <div key={row.label} className="flex items-baseline gap-2 text-xs">
          <row.icon
            aria-hidden
            className="text-muted-foreground size-3.5 shrink-0 translate-y-0.5"
          />
          <span className="text-foreground w-28 shrink-0 font-semibold">
            {row.label}
          </span>
          <span className="min-w-0">{row.meaning}</span>
        </div>
      ))}
    </div>
  );
}

function BalanceColumn(args: {
  heading: string;
  rows: Array<{ name: string; amount: number }>;
}) {
  const total = args.rows.reduce((sum, row) => sum + row.amount, 0);
  return (
    <div className="flex min-w-0 flex-col">
      <div className="text-foreground text-xs font-semibold">
        {args.heading}
      </div>
      <div className="mt-2 flex-1 space-y-1">
        {args.rows.map((row) => (
          <div
            key={row.name}
            className="flex items-baseline justify-between gap-3 text-xs"
          >
            <span className="min-w-0 truncate">{row.name}</span>
            <span className="tabular-nums">{fmtAmount(row.amount)}</span>
          </div>
        ))}
      </div>
      <div className="border-border text-foreground mt-2 flex items-baseline justify-between gap-3 border-t pt-2 text-xs font-semibold">
        <span>Total</span>
        <span className="tabular-nums">{fmtAmount(total)}</span>
      </div>
    </div>
  );
}

// The Income shares grid from the Setup page, drawn static at 100%.
function IncomeSharesFigure() {
  const wallets = ["Checking", "Joint"];
  const funds = [
    { name: "Groceries", color: GROCERIES, savings: false, shares: [20, 0] },
    { name: "Rent", color: RENT, savings: false, shares: [0, 30] },
    { name: "Savings", color: SAVINGS_COLOR, savings: true, shares: [0, 50] },
  ];
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

  return (
    <table className="w-full text-xs tabular-nums">
      <thead>
        <tr>
          <th />
          {wallets.map((wallet) => (
            <th
              key={wallet}
              className="text-foreground px-2 pb-2 text-right font-medium"
            >
              {wallet}
            </th>
          ))}
          <th />
        </tr>
      </thead>
      <tbody>
        {funds.map((fund) => (
          <tr key={fund.name}>
            <th className="text-foreground py-1 pr-2 text-left font-medium">
              <span className="inline-flex items-center gap-1.5">
                <Swatch color={fund.color.bg} hatched={fund.savings} />
                {fund.name}
              </span>
            </th>
            {fund.shares.map((share, i) => (
              <td key={wallets[i]} className="px-2 py-1">
                <div className="flex items-center gap-2">
                  <div className="bg-muted relative h-3 min-w-6 flex-1 overflow-hidden rounded-sm">
                    <div
                      className="absolute inset-y-0 left-0"
                      style={{
                        width: `${share}%`,
                        backgroundColor: fund.color.bg,
                        ...(fund.savings ? { backgroundImage: HATCH } : {}),
                      }}
                    />
                    <div
                      className="text-foreground/15 absolute inset-y-0 right-0"
                      style={{
                        left: `${share}%`,
                        backgroundImage: LOCKED_HATCH,
                      }}
                    />
                  </div>
                  <span className="text-foreground w-8 text-right font-medium">
                    {share === 0 ? "" : `${share}%`}
                  </span>
                </div>
              </td>
            ))}
            <td className="py-1 pl-2 text-right">{sum(fund.shares)}%</td>
          </tr>
        ))}
        <tr>
          <td />
          {wallets.map((wallet, i) => (
            <td key={wallet} className="px-2 pt-2 text-right">
              {sum(funds.map((fund) => fund.shares[i]))}%
            </td>
          ))}
          <td className="text-foreground pt-2 pl-2 text-right">100%</td>
        </tr>
      </tbody>
    </table>
  );
}

function KeystrokeRow(args: { typed: string; result: string }) {
  return (
    <div className="flex items-center gap-3 text-xs">
      <span className="border-border bg-background inline-flex w-20 justify-center rounded-md border px-2 py-1 font-mono tabular-nums">
        {args.typed}
      </span>
      <span aria-hidden className="text-muted-foreground">
        →
      </span>
      <span className="text-foreground font-semibold tabular-nums">
        {args.result}
      </span>
    </div>
  );
}

// The cleared/pending notation the balance tables use, pulled apart.
function ClearedPendingFigure() {
  return (
    <div className="flex flex-col gap-3">
      <div className="text-xl tabular-nums">
        <span className="font-semibold">{fmtAmount(590)}</span>
        <span className="text-muted-foreground ml-2">[+$190.00]</span>
      </div>
      <div className="space-y-1.5 text-xs">
        <div className="flex items-baseline gap-2">
          <span className="text-foreground w-24 shrink-0 font-semibold tabular-nums">
            {fmtAmount(590)}
          </span>
          <span>cleared balance</span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="w-24 shrink-0 tabular-nums">[+$190.00]</span>
          <span>pending change, not cleared yet</span>
        </div>
      </div>
    </div>
  );
}

function OverspentFigure() {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-foreground font-medium">Dining</span>
          <span className="text-2xs bg-destructive/10 text-destructive inline-flex items-center rounded-full px-2 py-0.5 font-semibold">
            Overspent {fmtAmount(42)}
          </span>
        </div>
        <span className="text-foreground font-semibold tabular-nums">
          {fmtAmount(0)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-foreground font-medium">Savings</span>
        <span className="text-foreground font-semibold tabular-nums">
          {fmtAmount(258)}
        </span>
      </div>
    </div>
  );
}

/** The guide with no page chrome, rendered at /how-to-use and in onboarding. */
export function HowToUseGuide() {
  return (
    <div className="flex flex-col gap-8">
      <Section icon={ScaleIcon} title="Wallets and funds">
        <p>
          Every transaction line picks a{" "}
          <span className="text-foreground font-medium">wallet</span>, where the
          money sits, and a{" "}
          <span className="text-foreground font-medium">fund</span>, what the
          money is for.
        </p>

        <Figure caption="It left Checking and came out of Groceries.">
          <ExampleTransaction />
        </Figure>

        <p>
          Every line picks one of each, so your wallets and your funds always
          add up to the same total.
        </p>

        <Figure caption="Same $1,300, sorted two different ways.">
          <div className="grid grid-cols-2 gap-6">
            <BalanceColumn
              heading="Wallets"
              rows={[
                { name: "Checking", amount: 1240 },
                { name: "Cash", amount: 60 },
              ]}
            />
            <BalanceColumn
              heading="Funds"
              rows={[
                { name: "Groceries", amount: 300 },
                { name: "Rent", amount: 900 },
                { name: "Savings", amount: 100 },
              ]}
            />
          </div>
        </Figure>

        <p>
          Savings is a special fund. It can&apos;t be deleted, and it covers any
          other fund that overspends.
        </p>
        <p>New transactions start on the wallet and fund you use most.</p>
      </Section>

      <Section icon={SettingsIcon} title="Setting up">
        <p>
          Add a wallet for each account your money sits in, and a fund for each
          thing you set money aside for. You start with a Bank wallet and a
          Savings fund, and all income goes to Savings in Bank until you change
          your income shares. You can rename, add and delete them later on the
          Setup page.
        </p>
        <p>
          A new ledger starts at $0.00. To bring in money you already have, use
          Add transaction, not Add income, with one{" "}
          <span className="text-foreground font-medium">In</span> line per
          wallet for the amount in it. Put it in{" "}
          <span className="text-foreground font-medium">Savings</span> unless
          it&apos;s already set aside for something. For a card you owe on, use
          an <span className="text-foreground font-medium">Out</span> line.
        </p>
      </Section>

      <Section icon={PercentIcon} title="Income shares">
        <p>
          Your{" "}
          <span className="text-foreground font-medium">income shares</span>{" "}
          decide where every paycheck goes. Each cell in the grid is the
          percentage of every income that lands in that fund and wallet.
          Together they must come to 100%.
        </p>

        <Figure caption="A $1,000 paycheck lands as $200 for Groceries in Checking, $300 for Rent in Joint and $500 for Savings in Joint.">
          <IncomeSharesFigure />
        </Figure>

        <p>
          To change them, press Edit on the Income shares card on Setup. Drag a
          cell&apos;s slider or type a number. A cell can only take what&apos;s
          left, the unhatched part of its track, so lower one cell before
          raising another. Press Enter in an empty cell to give it everything
          that&apos;s left. Nothing is saved until you press Save. Revert undoes
          every change.
        </p>
        <p>
          A fund or wallet with no share gets no income. Set its cells to 0
          before deleting it.
        </p>
        <p>
          Income splits by your shares to the cent when you record it. Add
          income shows the split before you save. Changing your shares later
          doesn&apos;t touch past income.
        </p>
      </Section>

      <Section icon={KeyboardIcon} title="Entering amounts">
        <p>
          Amount fields fill in from the right, so you never type a decimal
          point. Every amount field works this way, including the Minimum and
          Maximum filters.
        </p>

        <Figure>
          <div className="space-y-2">
            <KeystrokeRow typed="4200" result="$42.00" />
            <KeystrokeRow typed="5" result="$0.05" />
            <KeystrokeRow typed="120000" result="$1,200.00" />
          </div>
        </Figure>
      </Section>

      <Section icon={ClockIcon} title="Pending and cleared">
        <p>
          New transactions start as{" "}
          <span className="text-foreground font-medium">Pending</span>. Moves
          and income start cleared. Pending amounts stay out of your cleared
          balance until you clear them, and pending transactions show a Pending
          tag.
        </p>

        <Figure caption="Every balance in the app reads this way: the cleared figure first, the pending change in brackets.">
          <ClearedPendingFigure />
        </Figure>

        <p>
          To clear several at once, filter the Transactions page to Status
          Pending and press Clear pending. It clears only what matches your
          filters, and the button shows how many. To clear everything, use Clear
          all pending on the Overview.
        </p>
      </Section>

      <Section icon={TagsIcon} title="Transactions with several lines">
        <p>
          One transaction can span several wallets and funds. Press Add line in
          Add transaction. Each line has its own wallet, fund, direction, amount
          and Pending switch. With two or more lines, the transaction gets a
          description and each line can have its own. Net total shows what the
          whole transaction comes to.
        </p>

        <p>
          The transaction counts as pending if any one of its lines is pending.
        </p>
      </Section>

      <Section icon={ListIcon} title="Reading a transaction card">
        <p>The icon on the left of each transaction shows what kind it is.</p>

        <Figure>
          <CardIconLegend />
        </Figure>

        <p>
          The grey line above the description shows the date, wallet and fund.
          It reads <span className="text-foreground font-medium">Multiple</span>{" "}
          when the lines span more than one wallet or fund. Income shows no
          fund. Open the transaction to see the breakdown.
        </p>
        <p>
          A move between wallets or funds shows the amount moved and where it
          went, like Checking → Cash. Anything else that nets to $0.00, like a
          refund, shows ± and the amount that went each way.
        </p>
        <p>
          With a wallet or fund filter on, a card shows only the lines that
          match. With both on, a line has to match both. A move always shows in
          full. Open a card to see the whole transaction.
        </p>
        <p>
          The Direction filter checks those same matching lines, or every line
          with no wallet or fund filter on. All in and All out need every line
          to go that way. Overall in and Overall out go by the total. Any in and
          Any out need one line going that way, and Has both needs one each way.
        </p>
        <p>
          A wallet or fund you&apos;ve deleted shows as Name (deleted).
          Transactions that use one show a lock and can&apos;t be edited, only
          deleted, and only when that leaves the deleted wallet or fund at
          $0.00.
        </p>
      </Section>

      <Section icon={ChartColumnIcon} title="Analytics">
        <p>
          Money in and Money out leave out moves and any other transaction that
          nets to $0.00. Net counts the moves in and out of the wallets and
          funds you&apos;ve filtered to, so with a filter on it can differ from
          Money in less Money out.
        </p>
        <p>
          The Cash flow chart uses a log scale by default, so small and large
          amounts fit on one chart. Switch it to Linear to compare sizes
          directly. Average adds a rolling average line to each series on the
          trend charts.
        </p>
        <p>
          Balance on the Fund trend stops an overspent fund at $0.00, the same
          as Overview. With a search, fund or wallet filter on, it adds up only
          the matching transactions, so a fund can dip below $0.00.
        </p>
      </Section>

      <Section icon={ArrowLeftRightIcon} title="Moving money">
        <p>
          Use <span className="text-foreground font-medium">Move</span> in Add
          transaction. Pick a wallet and a fund on each side and the amount. To
          move between wallets, keep the fund the same on both sides. To move
          between funds, keep the wallet the same. A move changes where the
          money sits or what it&apos;s for, never the total.
        </p>
        <p>This is also how you empty a wallet or fund before deleting it.</p>
        <p>
          Edit on a move opens the Move form. If one side has cleared and the
          other is still pending, it opens as two lines instead, each with its
          own Pending switch.
        </p>
      </Section>

      <Section icon={TriangleAlertIcon} title="Overspending">
        <p>
          Funds don&apos;t go below $0.00. When one would, it stops at $0.00,
          shows an Overspent badge, and Savings covers the difference. A badge
          marked pending means the fund goes below $0.00 once its pending
          transactions clear.
        </p>

        <Figure caption="Dining went $42.00 over, so it shows $0.00 and Savings shows $42.00 less.">
          <OverspentFigure />
        </Figure>

        <p>
          Every overspent fund&apos;s shortfall comes off Savings, so Savings is
          the only fund that can go negative and it never shows a badge. A
          negative Savings means the overspent funds are short by more than
          Savings holds. Move money to them from other funds, record any income
          you haven&apos;t entered, or raise Savings&apos; income share.
        </p>
      </Section>

      <Section icon={Trash2Icon} title="Deleting wallets and funds">
        <p>
          You can delete a wallet or fund only when its balance is $0.00, both
          cleared and with pending, and it has no income share. An overspent
          fund shows $0.00 but isn&apos;t there yet, so move money in to cover
          it. Past transactions stay, marked (deleted).
        </p>

        <p>
          Savings can&apos;t be deleted, and you always keep at least one
          wallet.
        </p>
      </Section>
    </div>
  );
}
