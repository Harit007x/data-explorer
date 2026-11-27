// One SQS client for the whole process. Keys come from AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY.
import { SQSClient } from "@aws-sdk/client-sqs";
import { sqsConfig } from "./config";

const { region, endpoint, queueUrl } = sqsConfig();

export const sqs = new SQSClient({ region, endpoint });
export { queueUrl };
