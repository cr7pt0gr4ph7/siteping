import {
  CASE_INSENSITIVE_LIKE_OPERATOR,
  DRIZZLE_STORE_MESSAGE_PREFIX,
  DrizzleSitepingStore,
  GREATEST_VALUE_FUNCTION,
  INSERTED_ANNOTATIONS_CTE_ALIAS,
  INSERTED_FEEDBACK_CTE_ALIAS,
  POSTGRES_IDENTIFIER_MAX_BYTES,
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

// src/pg/gateway.ts
import { and, count, eq, getTableColumns, inArray, sql } from "drizzle-orm";
function castToColumnType(param, column) {
  return sql`CAST(${param} AS ${sql.raw(column.getSQLType())})`;
}
function createPgGateway(db, { sitepingFeedbacks, sitepingAnnotations, sitepingComments }) {
  const whereClause = (filter) => buildFeedbackWhere(sitepingFeedbacks, filter, CASE_INSENSITIVE_LIKE_OPERATOR.postgres);
  const feedbackColumns = feedbackRecordColumns(getTableColumns(sitepingFeedbacks));
  const commentColumns = recordColumns(getTableColumns(sitepingComments));
  const countMatching = async (where) => {
    const [totals] = await db.select({ total: count() }).from(sitepingFeedbacks).where(where);
    return totals?.total ?? 0;
  };
  return {
    /**
     * One statement, no interactive transaction (Neon HTTP has none): the
     * feedback insert is a CTE, and the annotation insert selects from it —
     * so annotations land only with the feedback row, atomically.
     */
    async insertFeedback(feedback, annotations) {
      const insertedFeedback = db.$with(INSERTED_FEEDBACK_CTE_ALIAS).as(
        db.insert(sitepingFeedbacks).values(withSearchableMessage(feedback)).onConflictDoNothing({ target: sitepingFeedbacks.clientId }).returning({ id: sitepingFeedbacks.id })
      );
      const statements = [insertedFeedback];
      if (annotations.length > 0) {
        statements.push(
          db.$with(INSERTED_ANNOTATIONS_CTE_ALIAS).as(
            db.insert(sitepingAnnotations).select(
              selectValues(
                sitepingAnnotations,
                annotations.map((annotation, position) => ({ ...annotation, position })),
                sql`EXISTS (SELECT 1 FROM ${insertedFeedback})`,
                castToColumnType
              )
            )
          )
        );
      }
      const inserted = await db.with(...statements).select({ id: insertedFeedback.id }).from(insertedFeedback);
      return inserted.length > 0;
    },
    async findFeedbacks(filter, { limit, offset }) {
      const where = whereClause(filter);
      const [rows, total] = await Promise.all([
        db.select(feedbackColumns).from(sitepingFeedbacks).where(where).orderBy(...newestFeedbackFirst(sitepingFeedbacks.createdAt, sitepingFeedbacks.creationSequence)).limit(limit).offset(offset),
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
      const inserted = await db.insert(sitepingComments).select(selectValues(sitepingComments, [values], condition, castToColumnType)).onConflictDoNothing({ target: sitepingComments.clientId }).returning({ id: sitepingComments.id });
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
        updatedAt: monotonicUpdatedAt(sitepingFeedbacks, updatedAt, GREATEST_VALUE_FUNCTION.postgres)
      }).where(eq(sitepingFeedbacks.id, id)).returning(feedbackColumns);
      return row ?? null;
    },
    async deleteById(id, options) {
      const rows = await db.delete(sitepingFeedbacks).where(eq(sitepingFeedbacks.id, id)).returning(deletedFeedbackColumns(sitepingFeedbacks, options));
      return rows.length > 0 ? toDeletedFeedbacks(rows) : null;
    },
    // Annotations and comments follow their feedback through the `ON DELETE CASCADE` foreign keys.
    async deleteByProject(projectName) {
      await db.delete(sitepingFeedbacks).where(eq(sitepingFeedbacks.projectName, projectName));
    },
    async deleteProjectChunk(projectName, chunkSize) {
      const chunkIds = db.select({ id: sitepingFeedbacks.id }).from(sitepingFeedbacks).where(eq(sitepingFeedbacks.projectName, projectName)).orderBy(sitepingFeedbacks.id).limit(chunkSize);
      const rows = await db.delete(sitepingFeedbacks).where(inArray(sitepingFeedbacks.id, chunkIds)).returning(deletedFeedbackColumns(sitepingFeedbacks, { collectScreenshotUrls: true }));
      return toDeletedFeedbacks(rows);
    },
    async findReferencedScreenshotUrls(screenshotUrls) {
      const rows = await db.selectDistinct({ screenshotUrl: sitepingFeedbacks.screenshotUrl }).from(sitepingFeedbacks).where(inArray(sitepingFeedbacks.screenshotUrl, [...screenshotUrls]));
      return new Set(rows.flatMap((row) => row.screenshotUrl === null ? [] : [row.screenshotUrl]));
    }
  };
}

// src/pg/tables.ts
import {
  bigint,
  doublePrecision,
  foreignKey,
  getTableConfig,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex
} from "drizzle-orm/pg-core";
function assertIdentifiersFitPostgres(tables) {
  const encoder = new TextEncoder();
  for (const table of tables) {
    const { name, indexes, foreignKeys } = getTableConfig(table);
    const identifiers = [
      name,
      ...indexes.flatMap((tableIndex) => tableIndex.config.name ?? []),
      ...foreignKeys.map((key) => key.getName())
    ];
    for (const identifier of identifiers) {
      const bytes = encoder.encode(identifier).length;
      if (bytes > POSTGRES_IDENTIFIER_MAX_BYTES) {
        throw new RangeError(
          `${DRIZZLE_STORE_MESSAGE_PREFIX}: "${identifier}" is ${bytes} bytes long, over PostgreSQL's ${POSTGRES_IDENTIFIER_MAX_BYTES}-byte identifier limit \u2014 pass shorter table names to createSitepingPgTables`
        );
      }
    }
  }
}
function createSitepingPgTables(names = DEFAULT_SITEPING_TABLE_NAMES) {
  const sitepingFeedbacks = pgTable(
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
      screenshotRegion: jsonb("screenshot_region").$type(),
      diagnostics: jsonb("diagnostics").$type(),
      context: jsonb("context").$type(),
      viewport: text("viewport").notNull(),
      userAgent: text("user_agent").notNull(),
      authorName: text("author_name").notNull(),
      authorEmail: text("author_email").notNull(),
      clientId: text("client_id").notNull(),
      resolvedAt: timestamp("resolved_at", { withTimezone: true, precision: 3 }),
      createdAt: timestamp("created_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
      updatedAt: timestamp("updated_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
      // Database-wide insertion ordinal: breaks `createdAt` ties between rows created in the
      // same millisecond, by any store instance or process — or by the host application
      // inserting directly — so "newest first" and offset pages stay stable. The database
      // assigns it on every insert. Internal — never part of the feedback record.
      creationSequence: bigint("creation_sequence", { mode: "number" }).generatedAlwaysAsIdentity(),
      // `message` lowercased in JavaScript (`String.prototype.toLowerCase`, Unicode-aware), the
      // column the text search reads: `ILIKE` folds case with the collation / `LC_CTYPE`, so under
      // `C` `Échec` would not match `échec`. The store fills it on insert (a feedback's message
      // never changes); rows written by the host application stay NULL and the search falls
      // back to `message ILIKE`. Internal — never part of the feedback record.
      messageSearch: text("message_search")
    },
    (table) => [
      uniqueIndex(`${names.feedbacks}_client_id_key`).on(table.clientId),
      index(`${names.feedbacks}_project_status_created_idx`).on(table.projectName, table.status, table.createdAt),
      index(`${names.feedbacks}_project_url_idx`).on(table.projectName, table.url)
    ]
  );
  const sitepingAnnotations = pgTable(
    names.annotations,
    {
      id: text("id").primaryKey(),
      feedbackId: text("feedback_id").notNull(),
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
      xPct: doublePrecision("x_pct").notNull(),
      yPct: doublePrecision("y_pct").notNull(),
      wPct: doublePrecision("w_pct").notNull(),
      hPct: doublePrecision("h_pct").notNull(),
      scrollX: doublePrecision("scroll_x").notNull(),
      scrollY: doublePrecision("scroll_y").notNull(),
      viewportW: integer("viewport_w").notNull(),
      viewportH: integer("viewport_h").notNull(),
      devicePixelRatio: doublePrecision("device_pixel_ratio").notNull().default(1),
      // Submission index within the feedback: `annotations[0]` is the primary anchor, and
      // every annotation of a feedback shares one `createdAt`. Rows the host application
      // inserts without it default to 0 and keep their `createdAt` order.
      position: integer("position").notNull().default(0),
      createdAt: timestamp("created_at", { withTimezone: true, precision: 3 }).notNull().defaultNow()
    },
    (table) => [
      foreignKey({
        name: `${names.annotations}_feedback_id_fk`,
        columns: [table.feedbackId],
        foreignColumns: [sitepingFeedbacks.id]
      }).onDelete("cascade"),
      index(`${names.annotations}_feedback_id_idx`).on(table.feedbackId)
    ]
  );
  const sitepingComments = pgTable(
    names.comments,
    {
      id: text("id").primaryKey(),
      feedbackId: text("feedback_id").notNull(),
      body: text("body").notNull(),
      authorName: text("author_name").notNull(),
      authorEmail: text("author_email").notNull(),
      authorRole: text("author_role").$type().notNull().default("client"),
      clientId: text("client_id").notNull(),
      createdAt: timestamp("created_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
      // Posting index within the thread, assigned by the insert itself: breaks `createdAt`
      // ties so a thread reads in posting order. Rows the host application inserts without
      // it default to 0 and keep their `createdAt` order.
      position: integer("position").notNull().default(0)
    },
    (table) => [
      foreignKey({
        name: `${names.comments}_feedback_id_fk`,
        columns: [table.feedbackId],
        foreignColumns: [sitepingFeedbacks.id]
      }).onDelete("cascade"),
      uniqueIndex(`${names.comments}_client_id_key`).on(table.clientId),
      index(`${names.comments}_feedback_created_idx`).on(table.feedbackId, table.createdAt)
    ]
  );
  assertIdentifiersFitPostgres([sitepingFeedbacks, sitepingAnnotations, sitepingComments]);
  return { sitepingFeedbacks, sitepingAnnotations, sitepingComments };
}

// src/pg/index.ts
function createPgSitepingStore(db, options = {}) {
  const { tables = createSitepingPgTables(), ...storeOptions } = options;
  return new DrizzleSitepingStore(createPgGateway(primaryOf(db), tables), storeOptions);
}
export {
  DEFAULT_SITEPING_TABLE_NAMES,
  StoreDuplicateError,
  StoreLimitError,
  StoreNotFoundError,
  StorePersistenceError,
  StoreValueTooLongError,
  createPgSitepingStore,
  createSitepingPgTables,
  isStoreDuplicate,
  isStoreLimit,
  isStoreNotFound,
  isStorePersistence,
  isStoreValueTooLong
};
//# sourceMappingURL=pg.js.map