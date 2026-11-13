import * as cdk from "aws-cdk-lib";
import * as budgets from "aws-cdk-lib/aws-budgets";
import type { Construct } from "constructs";

/** Monthly USD limits that send an email alert when actual spend reaches them. */
export const BUDGET_ALERT_LIMITS_USD = [25, 50] as const;

export type BudgetStackProps = cdk.StackProps & {
  readonly alertEmail: string;
};

/** One AWS Budgets alert per limit. Each alert emails the address from BUDGET_ALERT_EMAIL. */
export class BudgetStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: BudgetStackProps) {
    super(scope, id, props);

    for (const limit of BUDGET_ALERT_LIMITS_USD) {
      new budgets.CfnBudget(this, `Budget${limit}Usd`, {
        budget: {
          budgetName: `ghost-narrator-${limit}-usd`,
          budgetType: "COST",
          timeUnit: "MONTHLY",
          budgetLimit: { amount: limit, unit: "USD" },
        },
        notificationsWithSubscribers: [
          {
            notification: {
              notificationType: "ACTUAL",
              comparisonOperator: "GREATER_THAN",
              threshold: 100,
              thresholdType: "PERCENTAGE",
            },
            subscribers: [{ subscriptionType: "EMAIL", address: props.alertEmail }],
          },
        ],
      });
    }
  }
}
