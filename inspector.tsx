// The inspector: the MCP servers at a place with their state, and a search over all their tools.
//
// It reads each server as the person looking, through the MCP kind's Read alone: `status`, `tools` and `alias`. The
// tools' schemas and calls are the agents' (Use), so the inspector shows neither.

import { Container, CopyButton, Heading, Stack, Text } from "@earendil-works/elanor-react";
import { mayMake, PI_WORKSPACE, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { McpServerKind } from "@earendil-works/pi-roam/v1/mcp";
import {
	ActionRow,
	AddIcon,
	AddThing,
	type AppProps,
	BuildIcon,
	ErrorLine,
	LanIcon,
	RowHeading,
	RowList,
	RowNote,
	RowSheet,
	SearchField,
	SwitchRow,
	TextRow,
	useHeldEach,
	useLinks,
	useMessages,
	useMessageText,
	useThings,
	useWorkspace,
	ValueRow,
} from "@earendil-works/pi-roam/v1/web";
import { useMemo, useState } from "react";
import styles from "./inspector.module.css";
import { type InspectedTool, inspect, type ListedServer, needsAttention, search } from "./inventory.ts";
import { messages } from "./messages.ts";

/** What the inspector reads of a server: members of its Read alone. */
const READ = ["name", "status", "tools", "alias"] as const;

/** The most tools drawn at once. */
const MAX_ROWS = 200;

/** What Global gives: its own id, which links need (`PI_WORKSPACE` only holds it). */
const INFO = ["info"] as const;

/** What a place says the reader may make there. */
const MAKES = ["makes"] as const;

/** The app: the place the address is at, Global at home. */
export function InspectorScreen({ path }: AppProps) {
	const { t } = useMessages(messages);
	const place = path.length > 1 ? path.at(-1) : undefined;
	return (
		<Container>
			<Stack className={styles.page} gap="medium">
				<Heading level={1}>{t("app")}</Heading>
				<Text>{place === undefined ? t("scopeGlobal") : t("scope", place.name)}</Text>
				{place === undefined ? <Global /> : <Inventory key={place.workspace} workspace={place.workspace} />}
				<RowNote>{t("fileServers")}</RowNote>
			</Stack>
		</Container>
	);
}

/** Global's servers, once its id is known. */
function Global() {
	const { t } = useMessages(messages);
	const pi = useWorkspace(PI_WORKSPACE, INFO);
	if (pi.kind === "loading") return <Text>{t("loading")}</Text>;
	if (pi.kind === "failed") return <ErrorLine text={pi.error} />;
	if (pi.kind === "unavailable") return <Text>{pi.why ?? t("unavailable")}</Text>;
	return <Inventory workspace={pi.held.data.info.workspace} />;
}

/** The servers at `workspace` and coming down to it, and their tools. */
function Inventory({ workspace }: { readonly workspace: WorkspaceId }) {
	const { t } = useMessages(messages);
	const textOf = useMessageText();
	const links = useLinks();
	const listed = useThings(workspace, { kind: McpServerKind });
	const rows = useMemo(() => (listed.kind === "ready" ? listed.rows.filter((row) => !row.hidden) : []), [listed]);
	const params = useMemo(() => rows.map((row) => ({ workspace, thing: row.thing })), [rows, workspace]);
	const holds = useHeldEach(McpServerKind.contract, params, READ);
	const tools = useMemo(() => {
		const servers: ListedServer[] = [];
		rows.forEach((row, at) => {
			const hold = holds[at];
			if (hold?.kind !== "ready") return;
			const { name, alias, tools } = hold.held.data;
			servers.push({ id: row.thing, name, alias, tools });
		});
		return inspect(servers);
	}, [rows, holds]);

	if (listed.kind === "loading") return <Text>{t("loading")}</Text>;
	if (listed.kind === "failed") return <ErrorLine text={listed.error} />;
	if (listed.kind === "unavailable") return <Text>{listed.why ?? t("unavailable")}</Text>;
	const hidden = listed.rows.length - rows.length;
	const loading = holds.some((hold) => hold.kind === "loading");
	return (
		<>
			<section>
				<RowHeading>{t("servers")}</RowHeading>
				<RowList>
					{rows.map((row, at) => {
						const hold = holds[at];
						const href = links.href({ kind: "thing", workspace, thing: row.thing }, { kind: "settings" });
						const data = { "data-inspector-server": row.name };
						if (hold?.kind !== "ready") {
							const value = hold === undefined || hold.kind === "loading" ? t("loading") : t("unavailable");
							const why =
								hold?.kind === "failed" ? hold.error : hold?.kind === "unavailable" ? hold.why : undefined;
							return (
								<ValueRow
									data={data}
									description={why}
									href={href}
									Icon={LanIcon}
									key={row.thing}
									label={row.name}
									value={value}
								/>
							);
						}
						const { name, status, tools } = hold.held.data;
						const problem = status.kind === "connected" ? null : status.problem;
						const state = `${t(status.kind)} · ${t("toolCount", tools.length)}`;
						return (
							<ValueRow
								data={data}
								description={problem === null ? state : `${state}. ${textOf(problem.message)}`}
								href={href}
								Icon={LanIcon}
								key={row.thing}
								label={name}
							/>
						);
					})}
				</RowList>
				<AddServer workspace={workspace} />
				{rows.length === 0 ? <RowNote>{t("noServers")}</RowNote> : null}
				{hidden > 0 ? <RowNote>{t("hidden", hidden)}</RowNote> : null}
			</section>
			{rows.length === 0 ? null : <Tools loading={loading} tools={tools} workspace={workspace} />}
		</>
	);
}

/** Adds a server at `workspace` through Pi Roam's own form; nothing for a reader who may not add one there. */
function AddServer({ workspace }: { readonly workspace: WorkspaceId }) {
	const { t } = useMessages(messages);
	const place = useWorkspace(workspace, MAKES);
	const [adding, setAdding] = useState(false);
	const close = () => setAdding(false);
	if (place.kind !== "ready" || !mayMake(place.held.data.makes, McpServerKind)) return null;
	return (
		<>
			<RowList>
				<ActionRow
					data={{ "data-inspector-add": "" }}
					Icon={AddIcon}
					label={t("addServer")}
					onChoose={() => setAdding(true)}
				/>
			</RowList>
			{adding ? (
				<AddThing onAdded={close} onClose={close} start={{ kind: McpServerKind.name }} workspace={workspace} />
			) : null}
		</>
	);
}

/** The search over `tools`, and the sheet of the one chosen. */
function Tools({
	loading,
	tools,
	workspace,
}: {
	readonly loading: boolean;
	readonly tools: readonly InspectedTool[];
	readonly workspace: WorkspaceId;
}) {
	const { t } = useMessages(messages);
	const [query, setQuery] = useState("");
	const [attentionOnly, setAttentionOnly] = useState(false);
	const [chosen, setChosen] = useState<string>();
	const found = useMemo(() => {
		const matching = search(tools, query);
		return attentionOnly ? matching.filter(needsAttention) : matching;
	}, [tools, query, attentionOnly]);
	const shown = found.slice(0, MAX_ROWS);
	const open = tools.find((tool) => tool.key === chosen);
	return (
		<section>
			<RowHeading>{t("tools")}</RowHeading>
			<SearchField
				autoFocus={false}
				clearLabel={t("clear")}
				onChange={setQuery}
				placeholder={t("search")}
				value={query}
			/>
			<RowList>
				<SwitchRow checked={attentionOnly} label={t("attentionOnly")} onChange={setAttentionOnly} />
			</RowList>
			<div aria-live="polite">
				<RowNote>{loading ? t("loading") : t("toolCount", found.length)}</RowNote>
			</div>
			<RowList>
				{shown.map((tool) => (
					<ValueRow
						data={{ "data-inspector-tool": tool.name }}
						description={firstLine(tool.description) || t("undescribed")}
						key={tool.key}
						label={tool.name}
						onChoose={() => setChosen(tool.key)}
						value={tool.serverName}
					/>
				))}
			</RowList>
			{found.length === 0 && !loading ? <RowNote>{t(tools.length === 0 ? "noTools" : "noMatches")}</RowNote> : null}
			{found.length > shown.length ? <RowNote>{t("more", found.length - shown.length)}</RowNote> : null}
			{open === undefined ? null : (
				<ToolSheet onClose={() => setChosen(undefined)} tool={open} workspace={workspace} />
			)}
		</section>
	);
}

/** One tool whole: its call name, description, findings and server. */
function ToolSheet({
	onClose,
	tool,
	workspace,
}: {
	readonly onClose: () => void;
	readonly tool: InspectedTool;
	readonly workspace: WorkspaceId;
}) {
	const { t } = useMessages(messages);
	const links = useLinks();
	return (
		<RowSheet
			data={{ "data-inspector-sheet": tool.name }}
			Icon={BuildIcon}
			line={tool.title === "" ? tool.serverName : tool.title}
			onClose={onClose}
			title={tool.name}
		>
			{() => (
				<>
					<RowHeading>{t("callName")}</RowHeading>
					<RowList>
						{tool.callName === undefined ? (
							<TextRow empty="" text={t("callNameChanged")} whole />
						) : (
							<ValueRow
								control={<CopyButton aria-label={t("copy")} copiedLabel={t("copied")} value={tool.callName} />}
								label={<code className={styles.callName}>{tool.callName}</code>}
							/>
						)}
					</RowList>
					<RowHeading>{t("description")}</RowHeading>
					<RowList>
						<TextRow empty={t("undescribed")} text={tool.description.trim()} whole />
					</RowList>
					{tool.alsoOn.length === 0 ? null : (
						<>
							<RowHeading>{t("findings")}</RowHeading>
							<RowList>
								<TextRow empty="" text={t("alsoOn", tool.alsoOn.join(", "))} whole />
							</RowList>
						</>
					)}
					<RowList>
						<ValueRow
							href={links.href({ kind: "thing", workspace, thing: tool.server }, { kind: "settings" })}
							Icon={LanIcon}
							label={t("server")}
							value={tool.serverName}
						/>
					</RowList>
				</>
			)}
		</RowSheet>
	);
}

function firstLine(text: string): string {
	return text.trim().split("\n", 1)[0] ?? "";
}
