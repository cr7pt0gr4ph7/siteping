import {
  CASE_INSENSITIVE_LIKE_OPERATOR,
  DRIZZLE_STORE_MESSAGE_PREFIX,
  DrizzleSitepingStore,
  GREATEST_VALUE_FUNCTION,
  StoreDuplicateError,
  StoreLimitError,
  StoreNotFoundError,
  StorePersistenceError,
  StoreValueTooLongError,
  buildFeedbackWhere,
  deletedFeedbackColumns,
  feedbackRecordColumns,
  guardedCommentInsert,
  isStoreDuplicate,
  isStoreLimit,
  isStoreNotFound,
  isStorePersistence,
  isStoreValueTooLong,
  monotonicUpdatedAt,
  newestFeedbackFirst,
  primaryOf,
  recordColumns,
  selectValues,
  toDeletedFeedbacks,
  withSearchableMessage
} from "./chunk-HP4M6HXL.js";
import {
  DEFAULT_SITEPING_TABLE_NAMES
} from "./chunk-ICY2AW6S.js";

// src/libsql/index.ts
import { is } from "drizzle-orm";
import { LibSQLDatabase } from "drizzle-orm/libsql/driver-core";

// src/libsql/gateway.ts
import { and, count, eq, getTableColumns, inArray, sql } from "drizzle-orm";
function createLibSQLGateway(db, { sitepingFeedbacks, sitepingAnnotations, sitepingComments }) {
  const whereClause = (filter) => buildFeedbackWhere(sitepingFeedbacks, filter, CASE_INSENSITIVE_LIKE_OPERATOR.sqlite);
  const feedbackColumns = feedbackRecordColumns(getTableColumns(sitepingFeedbacks));
  const commentColumns = recordColumns(getTableColumns(sitepingComments));
  const countMatching = async (where) => {
    const [totals] = await db.select({ total: count() }).from(sitepingFeedbacks).where(where);
    return totals?.total ?? 0;
  };
  const insertionOrder = sql`${sitepingFeedbacks}.rowid`;
  return {
    async insertFeedback(feedback, annotations) {
      const insertFeedbackRow = db.insert(sitepingFeedbacks).values(withSearchableMessage(feedback)).onConflictDoNothing({ target: sitepingFeedbacks.clientId }).returning({ id: sitepingFeedbacks.id });
      if (annotations.length === 0) return (await insertFeedbackRow).length > 0;
      const [inserted] = await db.batch([
        insertFeedbackRow,
        db.insert(sitepingAnnotations).select(
          selectValues(
            sitepingAnnotations,
            annotations.map((annotation, position) => ({ ...annotation, position })),
            sql`EXISTS (SELECT 1 FROM ${sitepingFeedbacks} WHERE ${sitepingFeedbacks.id} = ${feedback.id})`
          )
        )
      ]);
      return inserted.length > 0;
    },
    async findFeedbacks(filter, { limit, offset }) {
      const where = whereClause(filter);
      const [rows, total] = await Promise.all([
        db.select(feedbackColumns).from(sitepingFeedbacks).where(where).orderBy(...newestFeedbackFirst(sitepingFeedbacks.createdAt, insertionOrder)).limit(limit).offset(offset),
        countMatching(where)
      ]);
      return { rows, total };
    },
    async countFeedbacks(filter) {
      return countMatching(whereClause(filter));
    },
    async findAnnotations(feedbackIds) {
      return db.select(recordColumns(getTableColumns(sitepingAnnotations))).from(sitepingAnnotations).where(inArray(sitepingAnnotations.feedbackId, [...feedbackIds])).orderBy(sitepingAnnotations.createdAt, sitepingAnnotations.position);
    },
    async findComments(feedbackIds) {
      return db.select(commentColumns).from(sitepingComments).where(inArray(sitepingComments.feedbackId, [...feedbackIds])).orderBy(sitepingComments.createdAt, sitepingComments.position);
    },
    async findCommentByClientId(clientId) {
      const [row] = await db.select(commentColumns).from(sitepingComments).where(eq(sitepingComments.clientId, clientId)).limit(1);
      return row ?? null;
    },
    async insertComment(comment, maxComments) {
      const { values, condition } = guardedCommentInsert(
        { feedbacks: sitepingFeedbacks, comments: sitepingComments },
        comment,
        maxComments
      );
      const inserted = await db.insert(sitepingComments).select(selectValues(sitepingComments, [values], condition)).onConflictDoNothing({ target: sitepingComments.clientId }).returning({ id: sitepingComments.id });
      return inserted.length > 0;
    },
    async deleteComment(feedbackId, commentId) {
      const deleted = await db.delete(sitepingComments).where(and(eq(sitepingComments.id, commentId), eq(sitepingComments.feedbackId, feedbackId))).returning({ id: sitepingComments.id });
      return deleted.length > 0;
    },
    async findByClientId(clientId) {
      const [row] = await db.select(feedbackColumns).from(sitepingFeedbacks).where(eq(sitepingFeedbacks.clientId, clientId)).limit(1);
      return row ?? null;
    },
    async findProjectName(id) {
      const [row] = await db.select({ projectName: sitepingFeedbacks.projectName }).from(sitepingFeedbacks).where(eq(sitepingFeedbacks.id, id)).limit(1);
      return row?.projectName ?? null;
    },
    async updateStatus(id, { status, resolvedAt, updatedAt }) {
      const [row] = await db.update(sitepingFeedbacks).set({
        status,
        resolvedAt,
        updatedAt: monotonicUpdatedAt(sitepingFeedbacks, updatedAt, GREATEST_VALUE_FUNCTION.sqlite)
      }).where(eq(sitepingFeedbacks.id, id)).returning(feedbackColumns);
      return row ?? null;
    },
    async deleteById(id, options) {
      const [, , deleted] = await db.batch([
        db.delete(sitepingAnnotations).where(eq(sitepingAnnotations.feedbackId, id)),
        db.delete(sitepingComments).where(eq(sitepingComments.feedbackId, id)),
        db.delete(sitepingFeedbacks).where(eq(sitepingFeedbacks.id, id)).returning(deletedFeedbackColumns(sitepingFeedbacks, options))
      ]);
      return deleted.length > 0 ? toDeletedFeedbacks(deleted) : null;
    },
    async deleteByProject(projectName) {
      const projectFeedbackIds = db.select({ id: sitepingFeedbacks.id }).from(sitepingFeedbacks).where(eq(sitepingFeedbacks.projectName, projectName));
      await db.batch([
        db.delete(sitepingAnnotations).where(inArray(sitepingAnnotations.feedbackId, projectFeedbackIds)),
        db.delete(sitepingComments).where(inArray(sitepingComments.feedbackId, projectFeedbackIds)),
        db.delete(sitepingFeedbacks).where(eq(sitepingFeedbacks.projectName, projectName))
      ]);
    },
    async deleteProjectChunk(projectName, chunkSize) {
      const chunkIds = db.select({ id: sitepingFeedbacks.id }).from(sitepingFeedbacks).where(eq(sitepingFeedbacks.projectName, projectName)).orderBy(sitepingFeedbacks.id).limit(chunkSize);
      const [, , deleted] = await db.batch([
        db.delete(sitepingAnnotations).where(inArray(sitepingAnnotations.feedbackId, chunkIds)),
        db.delete(sitepingComments).where(inArray(sitepingComments.feedbackId, chunkIds)),
        db.delete(sitepingFeedbacks).where(inArray(sitepingFeedbacks.id, chunkIds)).returning(deletedFeedbackColumns(sitepingFeedbacks, { collectScreenshotUrls: true }))
      ]);
      return toDeletedFeedbacks(deleted);
    },
    async findReferencedScreenshotUrls(screenshotUrls) {
      const rows = await db.selectDistinct({ screenshotUrl: sitepingFeedbacks.screenshotUrl }).from(sitepingFeedbacks).where(inArray(sitepingFeedbacks.screenshotUrl, [...screenshotUrls]));
      return new Set(rows.flatMap((row) => row.screenshotUrl === null ? [] : [row.screenshotUrl]));
    }
  };
}

// src/libsql/tables.ts
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
function createSitepingSqliteTables(names = DEFAULT_SITEPING_TABLE_NAMES) {
  const sitepingFeedbacks = sqliteTable(
    names.feedbacks,
    {
      id: text("id").primaryKey(),
      projectName: text("project_name").notNull(),
      type: text("type").$type().notNull(),
      message: text("message").notNull(),
      status: text("status").$type().notNull().default("open"),
      url: text("url").notNull(),
      urlPattern: text("url_pattern"),
      screenshotUrl: text("screenshot_url"),
      screenshotRegion: text("screenshot_region", { mode: "json" }).$type(),
      diagnostics: text("diagnostics", { mode: "json" }).$type(),
      context: text("context", { mode: "json" }).$type(),
      viewport: text("viewport").notNull(),
      userAgent: text("user_agent").notNull(),
      authorName: text("author_name").notNull(),
      authorEmail: text("author_email").notNull(),
      clientId: text("client_id").notNull(),
      resolvedAt: integer("resolved_at", { mode: "timestamp_ms" }),
      createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
      updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
      // `message` lowercased in JavaScript (`String.prototype.toLowerCase`, Unicode-aware), the
      // column the text search reads: SQLite's LIKE folds only ASCII case, so `Échec` would not
      // match `échec`. The store fills it on insert (a feedback's message never changes); rows
      // written by the host application stay NULL and the search falls back to `message` with
      // ASCII-only folding. Internal — never part of the feedback record.
      messageSearch: text("message_search")
    },
    (table) => [
      uniqueIndex(`${names.feedbacks}_client_id_key`).on(table.clientId),
      index(`${names.feedbacks}_project_status_created_idx`).on(table.projectName, table.status, table.createdAt),
      index(`${names.feedbacks}_project_url_idx`).on(table.projectName, table.url)
    ]
  );
  const sitepingAnnotations = sqliteTable(
    names.annotations,
    {
      id: text("id").primaryKey(),
      feedbackId: text("feedback_id").notNull().references(() => sitepingFeedbacks.id, { onDelete: "cascade" }),
      cssSelector: text("css_selector").notNull(),
      xpath: text("xpath").notNull(),
      textSnippet: text("text_snippet").notNull(),
      elementTag: text("element_tag").notNull(),
      elementId: text("element_id"),
      textPrefix: text("text_prefix").notNull(),
      textSuffix: text("text_suffix").notNull(),
      fingerprint: text("fingerprint").notNull(),
      neighborText: text("neighbor_text").notNull(),
      anchorKey: text("anchor_key"),
      xPct: real("x_pct").notNull(),
      yPct: real("y_pct").notNull(),
      wPct: real("w_pct").notNull(),
      hPct: real("h_pct").notNull(),
      scrollX: real("scroll_x").notNull(),
      scrollY: real("scroll_y").notNull(),
      viewportW: integer("viewport_w").notNull(),
      viewportH: integer("viewport_h").notNull(),
      devicePixelRatio: real("device_pixel_ratio").notNull().default(1),
      // Submission index within the feedback: `annotations[0]` is the primary anchor, and
      // every annotation of a feedback shares one `createdAt`. Rows the host application
      // inserts without it default to 0 and keep their `createdAt` order.
      position: integer("position").notNull().default(0),
      createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull()
    },
    (table) => [index(`${names.annotations}_feedback_id_idx`).on(table.feedbackId)]
  );
  const sitepingComments = sqliteTable(
    names.comments,
    {
      id: text("id").primaryKey(),
      feedbackId: text("feedback_id").notNull().references(() => sitepingFeedbacks.id, { onDelete: "cascade" }),
      body: text("body").notNull(),
      authorName: text("author_name").notNull(),
      authorEmail: text("author_email").notNull(),
      authorRole: text("author_role").$type().notNull().default("client"),
      clientId: text("client_id").notNull(),
      createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
      // Posting index within the thread, assigned by the insert itself: breaks `createdAt`
      // ties so a thread reads in posting order. Rows the host application inserts without
      // it default to 0 and keep their `createdAt` order.
      position: integer("position").notNull().default(0)
    },
    (table) => [
      uniqueIndex(`${names.comments}_client_id_key`).on(table.clientId),
      index(`${names.comments}_feedback_created_idx`).on(table.feedbackId, table.createdAt)
    ]
  );
  return { sitepingFeedbacks, sitepingAnnotations, sitepingComments };
}

// src/libsql/index.ts
function createLibSQLSitepingStore(db, options = {}) {
  const primary = primaryOf(db);
  if (!is(primary, LibSQLDatabase)) {
    throw new TypeError(
      `${DRIZZLE_STORE_MESSAGE_PREFIX}: createLibSQLSitepingStore needs a database from drizzle-orm/libsql \u2014 other SQLite drivers (Cloudflare D1, better-sqlite3\u2026) are not supported`
    );
  }
  const { tables = createSitepingSqliteTables(), ...storeOptions } = options;
  return new DrizzleSitepingStore(createLibSQLGateway(primary, tables), storeOptions);
}
export {
  DEFAULT_SITEPING_TABLE_NAMES,
  StoreDuplicateError,
  StoreLimitError,
  StoreNotFoundError,
  StorePersistenceError,
  StoreValueTooLongError,
  createLibSQLSitepingStore,
  createSitepingSqliteTables,
  isStoreDuplicate,
  isStoreLimit,
  isStoreNotFound,
  isStorePersistence,
  isStoreValueTooLong
};
//# sourceMappingURL=libsql.js.map