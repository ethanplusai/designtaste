import {
  ORIGIN,
  catalogSites,
  sitesById,
  formatPublicSite,
  createSavedList,
  getSavedList,
} from "./lists.js";
import { getFavoritesRanking } from "./favorites.js";
import { CATEGORIES, handleSubmission } from "./submit.js";

const SERVER_INFO = {
  name: "designtaste",
  version: "1.0.0",
};

const SUPPORTED_PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"];

const TOOLS = [
  {
    name: "search_sites",
    description:
      "Search and filter curated high-craft websites on designtaste.wtf by keyword, category, visual tag, or sort order (popular, curated, newest, az). Returns editorial notes, URLs, tags, and screenshot links.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Optional keyword search across site name, domain, tags, category, and description.",
        },
        category: {
          type: "string",
          enum: CATEGORIES,
          description: "Optional category filter.",
        },
        tag: {
          type: "string",
          description: "Optional visual style tag (e.g. Dark, Minimal, Typography, Motion, Editorial).",
        },
        sort: {
          type: "string",
          enum: ["popular", "curated", "newest", "az"],
          default: "popular",
          description:
            "Sort order: popular (most favorited first), curated, newest, or az.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 40,
          default: 12,
          description: "Maximum number of sites to return (1–40).",
        },
        offset: {
          type: "integer",
          minimum: 0,
          default: 0,
          description: "Pagination offset.",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "get_site",
    description:
      "Fetch full details, design observation, tags, URL, and screenshot links for one DesignTaste website by its id. Set include_image=true to also receive the 640×400 thumbnail image directly.",
    inputSchema: {
      type: "object",
      properties: {
        id: {
          type: "string",
          description: "Site slug ID (e.g. linear, anywr, stripe, rive).",
        },
        include_image: {
          type: "boolean",
          default: false,
          description: "If true, attach the 640×400 JPEG thumbnail as an image content block.",
        },
      },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "list_categories",
    description:
      "List all DesignTaste website categories with site counts and top visual tags.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "get_saved_list",
    description:
      "Load a human- or agent-curated DesignTaste saved list by its unique ID (e.g. dt_k8x4m2p9). Returns every website in the moodboard with design notes, tags, and screenshot URLs.",
    inputSchema: {
      type: "object",
      properties: {
        id: {
          type: "string",
          description: "Shared list ID (format: dt_xxxxxxxx).",
        },
        include_images: {
          type: "boolean",
          default: false,
          description:
            "If true, attach up to 6 site thumbnail images directly so vision models can inspect the moodboard.",
        },
      },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: true,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "create_saved_list",
    description:
      "Create a shareable DesignTaste saved list from valid site IDs (1–50 sites) and receive a unique dt_... ID plus a live designtaste.wtf/?list=... link to share with humans or other agents.",
    inputSchema: {
      type: "object",
      properties: {
        ids: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: 50,
          description: "Ordered list of DesignTaste site IDs (e.g. ['linear', 'anywr', 'vercel']).",
        },
        title: {
          type: "string",
          maxLength: 80,
          description: "Optional short title for the list (e.g. 'Dark Developer SaaS Direction').",
        },
      },
      required: ["ids"],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  {
    name: "submit_site",
    description:
      "Submit a public HTTPS website URL to the DesignTaste curation queue for review. No account required; rate-limited and deduplicated.",
    inputSchema: {
      type: "object",
      properties: {
        url: {
          type: "string",
          description: "Public HTTPS website URL to recommend.",
        },
        name: {
          type: "string",
          description: "Optional site name.",
        },
        category: {
          type: "string",
          enum: CATEGORIES,
          description: "Optional suggested category.",
        },
        note: {
          type: "string",
          maxLength: 500,
          description: "Optional brief note on what stands out visually.",
        },
      },
      required: ["url"],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
  },
];

const RESOURCES = [
  {
    uri: "designtaste://catalog/summary",
    name: "DesignTaste Catalog Summary",
    description:
      "Overview of the DesignTaste curated gallery, categories, total site count, and usage guidance.",
    mimeType: "application/json",
  },
  {
    uri: "designtaste://categories",
    name: "DesignTaste Categories",
    description: "Category counts and common design tags across designtaste.wtf.",
    mimeType: "application/json",
  },
];

const PROMPTS = [
  {
    name: "apply_saved_list",
    description:
      "Turn a shared DesignTaste saved list (dt_...) into concrete visual direction for a UI or website.",
    arguments: [
      {
        name: "list_id",
        description: "The shared DesignTaste list ID (e.g. dt_k8x4m2p9).",
        required: true,
      },
      {
        name: "project_goal",
        description: "Optional description of what you are designing or building.",
        required: false,
      },
    ],
  },
];

function buildCategoryStats() {
  const map = new Map();
  for (const cat of CATEGORIES) {
    map.set(cat, { category: cat, count: 0, topTags: new Map() });
  }
  for (const s of catalogSites) {
    const entry = map.get(s.category) || {
      category: s.category,
      count: 0,
      topTags: new Map(),
    };
    entry.count++;
    for (const tag of s.tags || []) {
      entry.topTags.set(tag, (entry.topTags.get(tag) || 0) + 1);
    }
    map.set(s.category, entry);
  }
  return [...map.values()].map((e) => ({
    category: e.category,
    count: e.count,
    topTags: [...e.topTags.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([tag]) => tag),
  }));
}

async function fetchThumbAsImageBlock(siteId, fetchImpl = fetch) {
  if (!sitesById.has(siteId)) return null;
  try {
    // Strictly fixed origin + validated catalog ID — never user-supplied URLs.
    const res = await fetchImpl(`${ORIGIN}/images/${siteId}-thumb.jpg`);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 250 * 1024) return null;
    return {
      type: "image",
      data: buf.toString("base64"),
      mimeType: "image/jpeg",
    };
  } catch {
    return null;
  }
}

async function executeTool(name, args = {}, ctx = {}) {
  const { clientKey = "anonymous", env = process.env, fetchImpl = fetch } = ctx;

  if (name === "list_categories") {
    const categories = buildCategoryStats();
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            { totalSites: catalogSites.length, categories },
            null,
            2,
          ),
        },
      ],
    };
  }

  if (name === "search_sites") {
    const query = String(args.query || "").trim().toLowerCase();
    const words = query ? query.split(/\s+/).filter(Boolean) : [];
    const category = args.category ? String(args.category).trim() : "";
    const tag = args.tag ? String(args.tag).trim().toLowerCase() : "";
    const sort = ["popular", "curated", "newest", "az"].includes(args.sort)
      ? args.sort
      : "popular";
    const limit = Math.min(40, Math.max(1, Number(args.limit) || 12));
    const offset = Math.max(0, Number(args.offset) || 0);

    let matches = catalogSites.filter((s) => {
      if (category && s.category !== category) return false;
      if (tag && !(s.tags || []).some((t) => t.toLowerCase() === tag)) {
        return false;
      }
      if (words.length) {
        const hay = [
          s.id,
          s.name,
          s.url,
          s.category,
          ...(s.tags || []),
          s.description,
          s.observation || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });

    const curatedIndex = new Map(catalogSites.map((s, i) => [s.id, i]));
    if (sort === "az") {
      matches = [...matches].sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === "newest") {
      matches = [...matches].sort(
        (a, b) =>
          b.capturedAt.localeCompare(a.capturedAt) ||
          curatedIndex.get(a.id) - curatedIndex.get(b.id),
      );
    } else if (sort === "popular") {
      const rankRes = await getFavoritesRanking({ env, fetchImpl });
      const rankList = rankRes?.body?.ranking || [];
      const rankMap = new Map(rankList.map((id, i) => [id, i]));
      matches = [...matches].sort((a, b) => {
        const ra = rankMap.has(a.id) ? rankMap.get(a.id) : 1000000 + curatedIndex.get(a.id);
        const rb = rankMap.has(b.id) ? rankMap.get(b.id) : 1000000 + curatedIndex.get(b.id);
        return ra - rb;
      });
    }

    const page = matches.slice(offset, offset + limit).map(formatPublicSite);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              totalMatches: matches.length,
              offset,
              limit,
              sort,
              sites: page,
            },
            null,
            2,
          ),
        },
      ],
    };
  }

  if (name === "get_site") {
    const id = String(args.id || "").trim().toLowerCase();
    const site = sitesById.get(id);
    if (!site) {
      return {
        isError: true,
        content: [{ type: "text", text: `No site found with id "${id}".` }],
      };
    }
    const content = [
      {
        type: "text",
        text: JSON.stringify(formatPublicSite(site), null, 2),
      },
    ];
    if (args.include_image) {
      const img = await fetchThumbAsImageBlock(site.id, fetchImpl);
      if (img) content.push(img);
    }
    return { content };
  }

  if (name === "get_saved_list") {
    const res = await getSavedList(args.id, { env, fetchImpl });
    if (res.status !== 200) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: res.body?.message || "Saved list not found.",
          },
        ],
      };
    }
    const content = [
      {
        type: "text",
        text: JSON.stringify(res.body.list, null, 2),
      },
    ];
    if (args.include_images) {
      const imgs = await Promise.all(
        res.body.list.sites
          .slice(0, 6)
          .map((s) => fetchThumbAsImageBlock(s.id, fetchImpl)),
      );
      for (const img of imgs) {
        if (img) content.push(img);
      }
    }
    return { content };
  }

  if (name === "create_saved_list") {
    const res = await createSavedList(
      { ids: args.ids, title: args.title },
      { clientKey, env, fetchImpl },
    );
    if (res.status !== 201) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: res.body?.message || "Could not create saved list.",
          },
        ],
      };
    }
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(res.body, null, 2),
        },
      ],
    };
  }

  if (name === "submit_site") {
    try {
      const res = await handleSubmission(
        {
          url: args.url,
          name: args.name,
          category: args.category,
          note: args.note,
        },
        {
          clientKey,
          token: env.GITHUB_SUBMISSIONS_TOKEN || "",
          repo: env.GITHUB_SUBMISSIONS_REPO,
          fetchImpl,
        },
      );
      return {
        isError: !res.body?.ok,
        content: [{ type: "text", text: JSON.stringify(res.body, null, 2) }],
      };
    } catch (err) {
      return {
        isError: true,
        content: [
          { type: "text", text: err?.message || "Invalid submission." },
        ],
      };
    }
  }

  return {
    isError: true,
    content: [{ type: "text", text: `Unknown tool: ${name}` }],
  };
}

function rpcOk(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

export async function handleMcpMessage(msg, ctx = {}) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
    return rpcError(null, -32600, "Invalid JSON-RPC 2.0 request.");
  }

  const { id, method, params } = msg;
  const isNotification = id === undefined || id === null;

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return null;
  }

  if (method === "ping") {
    return isNotification ? null : rpcOk(id, {});
  }

  if (method === "initialize") {
    const requested = params?.protocolVersion;
    const protocolVersion = SUPPORTED_PROTOCOLS.includes(requested)
      ? requested
      : SUPPORTED_PROTOCOLS[0];
    return rpcOk(id, {
      protocolVersion,
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
        prompts: { listChanged: false },
      },
      serverInfo: SERVER_INFO,
      instructions:
        "DesignTaste is an open curated website design inspiration gallery (designtaste.wtf). Use search_sites, get_site, and get_saved_list to inspect real web design craft, editorial notes, and screenshots without copying creator trademarks or assets. Use create_saved_list to share curated shortlists back to humans via designtaste.wtf/?list=<id>.",
    });
  }

  if (method === "tools/list") {
    return rpcOk(id, { tools: TOOLS });
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    if (typeof toolName !== "string") {
      return rpcError(id, -32602, "Missing tool name.");
    }
    const result = await executeTool(toolName, params?.arguments || {}, ctx);
    return rpcOk(id, result);
  }

  if (method === "resources/list") {
    return rpcOk(id, { resources: RESOURCES });
  }

  if (method === "resources/read") {
    const uri = params?.uri;
    if (uri === "designtaste://catalog/summary") {
      return rpcOk(id, {
        contents: [
          {
            uri,
            mimeType: "application/json",
            text: JSON.stringify(
              {
                name: "DesignTaste",
                website: ORIGIN,
                mcpEndpoint: `${ORIGIN}/api/mcp/`,
                totalSites: catalogSites.length,
                categories: buildCategoryStats(),
                note: "Independent curated website inspiration gallery. Designs and trademarks belong to their creators.",
              },
              null,
              2,
            ),
          },
        ],
      });
    }
    if (uri === "designtaste://categories") {
      return rpcOk(id, {
        contents: [
          {
            uri,
            mimeType: "application/json",
            text: JSON.stringify(buildCategoryStats(), null, 2),
          },
        ],
      });
    }
    return rpcError(id, -32002, `Resource not found: ${uri}`);
  }

  if (method === "prompts/list") {
    return rpcOk(id, { prompts: PROMPTS });
  }

  if (method === "prompts/get") {
    if (params?.name === "apply_saved_list") {
      const listId = String(params?.arguments?.list_id || "").trim();
      const goal = String(params?.arguments?.project_goal || "").trim();
      return rpcOk(id, {
        description: "Extract visual direction from a shared DesignTaste list.",
        messages: [
          {
            role: "user",
            content: {
              type: "text",
              text: [
                `Call the DesignTaste MCP tool get_saved_list with id="${listId}" and include_images=true.`,
                "Analyze the shared references for typography hierarchy, surface contrast, spacing rhythm, navigation structure, and interaction details.",
                goal
                  ? `Synthesize an original visual direction (palette, typography pairing, layout structure, and component feel) tailored to: ${goal}.`
                  : "Synthesize an original visual direction (palette, typography pairing, layout structure, and component feel) inspired by those references.",
                "Never copy any reference site's brand names, logos, copy, or proprietary artwork.",
              ].join("\n"),
            },
          },
        ],
      });
    }
    return rpcError(id, -32602, `Unknown prompt: ${params?.name}`);
  }

  return isNotification
    ? null
    : rpcError(id, -32601, `Method not found: ${method}`);
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body);
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 32 * 1024) {
      throw Object.assign(new Error("Payload too large."), { status: 413 });
    }
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : null;
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version",
  );

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method === "GET") {
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=300, stale-while-revalidate=600",
    );
    return res.status(200).json({
      name: "DesignTaste MCP",
      description:
        "Open, zero-auth Model Context Protocol server for browsing designtaste.wtf, reading shared saved lists (dt_...), and submitting websites.",
      endpoint: `${ORIGIN}/api/mcp/`,
      docs: `${ORIGIN}/mcp/`,
      transport: "streamable-http",
      auth: "none",
      totalSites: catalogSites.length,
      tools: TOOLS.map((t) => ({ name: t.name, description: t.description })),
      configExample: {
        mcpServers: {
          designtaste: {
            url: `${ORIGIN}/api/mcp/`,
          },
        },
      },
    });
  }

  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST, OPTIONS");
    return res.status(405).json(rpcError(null, -32600, "Method not allowed."));
  }

  const forwarded = String(req.headers?.["x-forwarded-for"] || "")
    .split(",")[0]
    .trim();
  const clientKey = forwarded || req.socket?.remoteAddress || "anonymous";

  try {
    const payload = await readJsonBody(req);
    if (Array.isArray(payload)) {
      if (payload.length === 0 || payload.length > 20) {
        return res
          .status(400)
          .json(rpcError(null, -32600, "Invalid JSON-RPC batch size."));
      }
      const responses = (
        await Promise.all(
          payload.map((item) => handleMcpMessage(item, { clientKey })),
        )
      ).filter(Boolean);
      if (responses.length === 0) return res.status(202).end();
      return res.status(200).json(responses);
    }

    const response = await handleMcpMessage(payload, { clientKey });
    if (!response) return res.status(202).end();
    return res.status(200).json(response);
  } catch (err) {
    const status = err?.status === 413 ? 413 : 400;
    return res
      .status(status)
      .json(rpcError(null, -32700, err?.message || "Invalid JSON payload."));
  }
}
