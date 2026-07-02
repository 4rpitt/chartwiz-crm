import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import { zId } from "../../lib/zod.js";
import { prisma } from "../../config/prisma.js";
import { logActivity } from "../../utils/activity.js";
import { NotFound } from "../../lib/errors.js";

export const notesRouter = Router();
notesRouter.use(authenticate);

const bodySchema = z.object({
  leadId: z.string(),
  body: z.string().min(1),
  isPinned: z.boolean().optional(),
});
const updateSchema = z.object({ body: z.string().min(1).optional(), isPinned: z.boolean().optional() });

notesRouter.get(
  "/",
  validate({ query: z.object({ leadId: z.string() }) }),
  asyncHandler(async (req, res) => {
    const notes = await prisma.note.findMany({
      where: { leadId: String(req.query.leadId) },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      include: { author: { select: { id: true, name: true, avatarColor: true } } },
    });
    res.json(notes);
  })
);

notesRouter.post(
  "/",
  validate({ body: bodySchema }),
  asyncHandler(async (req, res) => {
    const note = await prisma.note.create({
      data: {
        leadId: req.body.leadId,
        authorId: req.user!.sub,
        body: req.body.body,
        isPinned: req.body.isPinned ?? false,
      },
      include: { author: { select: { id: true, name: true, avatarColor: true } } },
    });
    await logActivity({ leadId: req.body.leadId, userId: req.user!.sub, type: "NOTE_ADDED", title: "Note added" });
    res.status(201).json(note);
  })
);

notesRouter.get(
  "/:id/history",
  validate({ params: zId }),
  asyncHandler(async (req, res) => {
    const history = await prisma.noteHistory.findMany({
      where: { noteId: req.params.id },
      orderBy: { createdAt: "desc" },
      include: { editor: { select: { id: true, name: true } } },
    });
    res.json(history);
  })
);

notesRouter.patch(
  "/:id",
  validate({ params: zId, body: updateSchema }),
  asyncHandler(async (req, res) => {
    const existing = await prisma.note.findUnique({ where: { id: req.params.id } });
    if (!existing) throw NotFound("Note not found");
    // snapshot previous body into history on content change
    if (req.body.body && req.body.body !== existing.body) {
      await prisma.noteHistory.create({
        data: { noteId: existing.id, editorId: req.user!.sub, body: existing.body },
      });
    }
    const note = await prisma.note.update({
      where: { id: req.params.id },
      data: { body: req.body.body ?? existing.body, isPinned: req.body.isPinned ?? existing.isPinned },
      include: { author: { select: { id: true, name: true, avatarColor: true } } },
    });
    res.json(note);
  })
);

notesRouter.delete(
  "/:id",
  validate({ params: zId }),
  asyncHandler(async (req, res) => {
    await prisma.note.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  })
);
