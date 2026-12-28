import { COMMENT_BODY_MAX_LENGTH, IDENTITY_FIELD_MAX_LENGTH, isValidEmail } from "@siteping/core";
import { CliError, type CommentInput } from "./source.js";

/** The server's own rules, checked here so they hold for a file too. */
export function commentInput({ body, authorName, authorEmail }: CommentInput): CommentInput {
  const input = { body: body.trim(), authorName: authorName.trim(), authorEmail: authorEmail.trim() };
  if (!input.body) throw new CliError("The message is empty");
  if (input.body.length > COMMENT_BODY_MAX_LENGTH) {
    throw new CliError(`The message is longer than ${COMMENT_BODY_MAX_LENGTH} characters`);
  }
  if (!input.authorName) throw new CliError("The author is empty");
  if (input.authorName.length > IDENTITY_FIELD_MAX_LENGTH) {
    throw new CliError(`The author is longer than ${IDENTITY_FIELD_MAX_LENGTH} characters`);
  }
  if (input.authorEmail && !isValidEmail(input.authorEmail)) {
    throw new CliError(`${input.authorEmail} is not an email address`);
  }
  return input;
}
