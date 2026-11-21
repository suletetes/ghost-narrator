import * as cdk from "aws-cdk-lib";
import * as budgets from "aws-cdk-lib/aws-budgets";
import type { Construct } from "constructs";

/** Monthly USD limits that send email alerts as spend grows toward them. */
export const BUDGET_ALERT_LIMITS_USD = [25, 50] as const;

/**
 * Warning thresholds (percent of a limit) plus the final 100% alert. Earlier ACTUAL alerts give a
 * chance to react before the cap is spent; the FORECASTED alert warns when the month's projected
 * spend is about to exceed the cap (BUG-048).
 */
const ACTUAL_THRESHOLDS_PERCENT = [50, 80, 100] as const;
const FORECASTED_THRESHOLD_PERCENT = 100;

export type BudgetStackProps = cdk.StackProps & {
  readonly alertEmail: string;
};

/**
 * AWS Budgets notifications per limit. Each one emails the address from BUDGET_ALERT_EMAIL.
 *
 * After the first deploy the owner must open the AWS Budgets console and confirm the subscription
 * to that email address; AWS sends a confirmation link and does not deliver alerts until it is
 * accepted. These budgets only notify: they do not attach an action to stop or throttle resources,
 * so reaching a limit never hard-caps spend. The reserved worker concurrency and the Polly/bedrock
 * call sites are the actual spend controls; the budgets are early warning only (audit finding 11).
 */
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
          ...ACTUAL_THRESHOLDS_PERCENT.map((threshold) => ({
            notification: {
              notificationType: "ACTUAL",
              comparisonOperator: "GREATER_THAN",
              threshold,
              thresholdType: "PERCENTAGE",
            },
            subscribers: [{ subscriptionType: "EMAIL", address: props.alertEmail }],
          })),
          {
            notification: {
              notificationType: "FORECASTED",
              comparisonOperator: "GREATER_THAN",
              threshold: FORECASTED_THRESHOLD_PERCENT,
              thresholdType: "PERCENTAGE",
            },
            subscribers: [{ subscriptionType: "EMAIL", address: props.alertEmail }],
          },
        ],
      });
    }
  }
}
