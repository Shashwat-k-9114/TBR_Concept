import { Tabs } from "@/components/console/ui";

export const FinanceTabs = ({ current }: { current: string }) => (
  <Tabs current={current} items={[
    { href: "/admin/finance", label: "Overview" }, { href: "/admin/finance/transactions", label: "Transactions" },
    { href: "/admin/finance/invoices", label: "Invoices" }, { href: "/admin/finance/budgets", label: "Budgets" }, { href: "/admin/finance/settings", label: "Company details" },
  ]} />
);
