# Contact form

The public pages use the HTTP endpoint from the CloudFormation stack `thejameskang-contact` in `us-west-2`. The file sync workflow excludes this directory. To change the service, update `contact.yml` and deploy it separately from the repository root.

```sh
aws cloudformation deploy --stack-name thejameskang-contact --region us-west-2 --template-file .github/contact/contact.yml --capabilities CAPABILITY_IAM
```

Manage the recipient privately in Amazon SNS. Keep exactly one confirmed email subscription on the stack’s Mailbox topic. Do not put the recipient in version control. Until confirmation, visitors can contact James on LinkedIn. Verify that the browser can open the form after confirming. An HTTP 202 response means SNS accepted the message. The inbox owner should check delivery separately.

The website never accepts a destination field from a visitor. Name, reply address and message text are unverified. Use a professional alias to respond if you want to keep your personal address private. Contact requests use AWS resources billed by usage. DynamoDB stores temporary submission counters with hashed keys. No message text or reply addresses are written to that table.
