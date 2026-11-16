// @vitest-environment node
import { describe, expect, it } from "vitest";
import { awsClientConfig } from "../lib/aws";

describe("awsClientConfig (audit finding 1)", () => {
  it("uses the OIDC role credentials when AWS_ROLE_ARN is set", () => {
    const config = awsClientConfig({
      AWS_REGION: "eu-west-1",
      AWS_ROLE_ARN: "arn:aws:iam::123456789012:role/booth",
    });
    expect(config.region).toBe("eu-west-1");
    expect(typeof config.credentials).toBe("function");
  });

  it("leaves credentials to the default chain when no role is set", () => {
    const config = awsClientConfig({ AWS_REGION: "eu-west-1" });
    expect(config).toEqual({ region: "eu-west-1" });
  });

  it("sets no region when none is given", () => {
    expect(awsClientConfig({})).toEqual({});
  });
});
