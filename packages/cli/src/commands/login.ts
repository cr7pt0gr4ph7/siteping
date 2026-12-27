import type { Command } from "commander";
import { deleteCredentials, saveCredentials } from "../feedback/credentials.js";
import { HttpSource } from "../feedback/http-source.js";
import { endpointUrl, type GlobalOptions, httpOptions, storeName } from "../feedback/options.js";
import { CliError } from "../feedback/source.js";
import { p } from "../prompts.js";
import { action } from "../utils/action.js";

/** The answer, or `null` when the user cancelled the prompt. */
async function ask(prompt: Promise<string | symbol>): Promise<string | null> {
  const answer = await prompt;
  // An empty answer to a password prompt comes back undefined.
  return typeof answer === "symbol" ? null : (answer ?? "").trim();
}

const required = (value: string | undefined) => (value?.trim() ? undefined : "Required");

async function login(options: GlobalOptions): Promise<void> {
  if (storeName(options) !== "http") throw new CliError("Only the http store has a login");
  const interactive = Boolean(process.stdin.isTTY);
  // Logging in again starts from the options alone: the saved login only suggests answers.
  const { storeUrl, storeProject, storeApiKey } = options;
  if (!interactive && !(storeUrl && storeProject)) {
    throw new CliError("Without a terminal to ask in, pass --store-url and --store-project");
  }
  let saved: ReturnType<typeof httpOptions> = {};
  try {
    saved = httpOptions({});
  } catch {
    // Damaged: this login replaces it.
  }

  const url =
    storeUrl ||
    (await ask(
      p.text({
        message: "Endpoint URL",
        placeholder: "https://example.com/api/siteping",
        initialValue: saved.url ?? "",
        validate: required,
      }),
    ));
  if (url === null) return p.cancel("Cancelled.");
  const project =
    storeProject ||
    (await ask(
      p.text({ message: "Project (the widget's projectName)", initialValue: saved.project ?? "", validate: required }),
    ));
  if (project === null) return p.cancel("Cancelled.");
  const apiKey =
    storeApiKey || (interactive ? await ask(p.password({ message: "API key (leave empty if it has none)" })) : "");
  if (apiKey === null) return p.cancel("Cancelled.");

  const credentials = { url: endpointUrl(url), project, ...(apiKey ? { apiKey } : {}) };
  const { total, feedbacks, permissions } = await new HttpSource(credentials).page({ limit: 1 });
  const path = saveCredentials(credentials);
  p.log.success(`Logged in to ${credentials.url}: ${total} feedback(s) in ${project}. Saved in ${path}`);
  // An endpoint with a public GET answers a wrong key too.
  if ((feedbacks[0]?.permissions?.canChangeStatus ?? permissions?.canDeleteAll) === false) {
    p.log.warn("This login can read the feedback, but may not be allowed to change it: check the API key");
  }
}

export function addLoginCommands(program: Command): void {
  program
    .command("login")
    .description("Save the endpoint, project and API key the feedback commands use")
    .configureHelp({ showGlobalOptions: true })
    .action(action((command) => login(command.optsWithGlobals<GlobalOptions>())));

  program
    .command("logout")
    .description("Delete the saved login")
    .action(
      action(() => {
        if (deleteCredentials()) p.log.success("Logged out");
        else p.log.info("Not logged in");
      }),
    );
}
