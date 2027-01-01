import { randomUUID, createHash } from "node:crypto";
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  rm,
  readdir,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { afterEach, describe, expect, it } from "vitest";
import { CatalogWorkerClient } from "../src/main/catalog-worker-client";
import { FolderStudio } from "../src/main/folder-studio";
import { prepareLibrary } from "../src/main/library";
import { ProductionService } from "../src/main/production-service";
import {
  emptyProductionInput,
  productionStage,
  scheduleInstant,
  stageIssue,
  validateProductionInput,
  type Production,
} from "../src/shared/production";

const roots: string[] = [];
const clients: CatalogWorkerClient[] = [];
const run = promisify(execFile);
afterEach(async () => {
  for (const c of clients.splice(0)) await c.close();
  for (const root of roots.splice(0)) {
    if (!root.startsWith(path.join(os.tmpdir(), "cutora-production-test-")))
      throw new Error("Fixture boundary");
    await rm(root, { recursive: true, force: true });
  }
});
async function setup(realVideo = false) {
  const root = await mkdtemp(path.join(os.tmpdir(), "cutora-production-test-"));
  roots.push(root);
  const store = path.join(root, "catalog-store");
  await mkdir(store);
  const lib = await prepareLibrary(store);
  const db = path.join(store, "catalog", "cutora.sqlite");
  const connect = () => {
    const c = new CatalogWorkerClient(
      path.resolve(".vite/test-worker/catalog-worker.cjs"),
      db,
      lib.marker.libraryId,
    );
    clients.push(c);
    return c;
  };
  const catalog = connect();
  const studio = new FolderStudio(
    catalog,
    () => null,
    () => {},
  );
  const source = path.join(root, "source");
  await mkdir(source);
  const file = path.join(source, "synthetic.mp4");
  if (realVideo)
    await run(
      path.resolve(".tools/runtime/ffmpeg/ffmpeg.exe"),
      [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "testsrc2=size=320x240:rate=25:duration=2",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=440:duration=2",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-shortest",
        file,
      ],
      { windowsHide: true, timeout: 30000 },
    );
  else await writeFile(file, "disposable metadata fixture");
  const folder = await studio.create("Fixture", "lavender", source);
  await studio.scan(folder.id);
  await studio.waitUntilIdle();
  const media = (
    await studio.list({ folderId: folder.id, search: "", offset: 0, limit: 10 })
  ).items[0];
  const command = (action: string, p: Record<string, unknown> = {}) =>
    catalog.request<Production>("production", { action, ...p });
  let doc = await command("create", { format: "reel" });
  doc = await command("save", {
    id: doc.id,
    version: doc.version,
    input: {
      ...doc.input,
      title: "Disposable production",
      channel: "Test page",
      goal: "Explain the synthetic pattern",
      story: "Start, process, result",
      hook: "A moving pattern",
      shots: [
        {
          id: randomUUID(),
          folderId: folder.id,
          assetId: media.assetId,
          name: media.fileName,
          inSeconds: 0,
          outSeconds: 1,
          role: "Opening",
        },
      ],
    },
  });
  return { root, store, catalog, connect, command, doc, studio, folder, file };
}
describe("production state and persistence", () => {
  it("keeps legacy approvals stable and invalidates them when a reference direction changes", async () => {
    const f = await setup();
    const legacy = { ...f.doc.input };
    delete legacy.referenceStyle;
    let p = await f.command("save", {
      id: f.doc.id,
      version: f.doc.version,
      input: legacy,
    });
    p = await f.command("approve-story", { id: p.id, version: p.version });
    const revision = p.revision;
    p = await f.command("save", {
      id: p.id,
      version: p.version,
      input: { ...p.input, referenceStyle: null },
    });
    expect(p.storyApproved).toBe(revision);
    expect(p.revision).toBe(revision);
    await expect(
      f.command("save", {
        id: p.id,
        version: p.version,
        input: { ...p.input, referenceStyle: "invented-style" },
      }),
    ).rejects.toThrow();
    p = await f.command("save", {
      id: p.id,
      version: p.version,
      input: { ...p.input, referenceStyle: "checklist-instruction-fa" },
    });
    expect(p.revision).toBe(revision + 1);
    expect(p.storyApproved).toBeNull();
    expect(p.input.referenceStyle).toBe("checklist-instruction-fa");
  });
  it("restores snapshots without restoring approvals and creates three source-linked reel drafts", async () => {
    const f=await setup();
    let p=await f.command("approve-story",{id:f.doc.id,version:f.doc.version});
    const out={id:randomUUID(),revision:p.revision,path:"fixture.mp4",name:"fixture.mp4",
      sha256:"a".repeat(64),size:10,duration:12,kind:"video",importedAt:new Date().toISOString()};
    p=await f.command("attach-output",{id:p.id,version:p.version,output:out});
    p=await f.command("approve-output",{id:p.id,version:p.version,outputId:out.id});
    const reels=await f.catalog.request<Production[]>("production",{action:"create-reels",id:p.id,version:p.version});
    expect(reels).toHaveLength(3);
    expect(reels.map(r=>r.input.shots[0].assetId)).toEqual([out.id,out.id,out.id]);
    expect(reels.map(r=>r.input.shots[0].inSeconds)).toEqual([0,4,8]);
    expect(reels.every(r=>r.input.shots[0].sourceKind==="production-output" && !r.outputApproved)).toBe(true);
    const prior=p;
    p=await f.command("save",{id:p.id,version:p.version,input:{...p.input,story:"Changed"}});
    const history=await f.catalog.request<Array<{version:number}>>("production",{action:"history",id:p.id});
    expect(history[0].version).toBe(prior.version);
    p=await f.command("restore",{id:p.id,version:p.version,restoreVersion:prior.version});
    expect(p.input.story).toBe(prior.input.story);
    expect(p.storyApproved).toBeNull();
    expect(p.outputs).toHaveLength(1);
  });
  it("validates input and resolves wall clocks without guessing ambiguous DST", () => {
    expect(() =>
      validateProductionInput({
        ...emptyProductionInput("reel"),
        targetSeconds: NaN,
      }),
    ).toThrow();
    expect(() =>
      validateProductionInput({
        ...emptyProductionInput("reel"),
        shots: [
          {
            id: randomUUID(),
            assetId: randomUUID(),
            folderId: randomUUID(),
            name: "x",
            role: "",
            inSeconds: 3,
            outSeconds: 2,
          },
        ],
      }),
    ).toThrow();
    expect(scheduleInstant("2026-11-05", "18:00", "Asia/Tehran")).toBe(
      "2026-11-05T14:30:00.000Z",
    );
    expect(() =>
      scheduleInstant("2026-11-01", "01:30", "America/New_York"),
    ).toThrow();
    expect(() =>
      scheduleInstant("2026-03-08", "02:30", "America/New_York"),
    ).toThrow();
    expect(() => scheduleInstant("2026-02-30", "12:30", "UTC")).toThrow();
  });
  it("persists drafts, rejects stale writes and enforces every forward gate", async () => {
    const f = await setup();
    const { doc, command } = f;
    expect(productionStage(doc)).toBe(1);
    await expect(
      command("schedule", {
        id: doc.id,
        version: doc.version,
        date: "2099-01-01",
        time: "12:00",
        timezone: "UTC",
      }),
    ).rejects.toThrow();
    const approved = await command("approve-story", {
      id: doc.id,
      version: doc.version,
    });
    expect(productionStage(approved)).toBe(2);
    await expect(
      command("save", { id: doc.id, version: doc.version, input: doc.input }),
    ).rejects.toThrow();
    await f.catalog.close();
    const reopened = f.connect();
    expect(
      await reopened.request("production", { action: "get", id: doc.id }),
    ).toEqual(approved);
    expect(await reopened.snapshot()).toMatchObject({ assets: 1 });
  });
  it("invalidates dependent approvals precisely while retaining old versions", async () => {
    const { doc, command } = await setup();
    let p = await command("approve-story", {
      id: doc.id,
      version: doc.version,
    });
    const output = {
      id: randomUUID(),
      revision: p.revision,
      path: "fixture-only.mp4",
      name: "fixture",
      sha256: "a".repeat(64),
      size: 10,
      duration: 1,
      kind: "video",
      importedAt: new Date().toISOString(),
    };
    p = await command("attach-output", {
      id: p.id,
      version: p.version,
      output,
    });
    p = await command("approve-output", {
      id: p.id,
      version: p.version,
      outputId: output.id,
    });
    p = await command("save", {
      id: p.id,
      version: p.version,
      input: { ...p.input, caption: "Caption", coverTitle: "Cover" },
    });
    expect(p.outputApproved).toBe(output.id);
    expect(p.storyApproved).toBe(p.revision);
    p = await command("cover", {
      id: p.id,
      version: p.version,
      outputId: output.id,
      path: "fixture-only.png",
      sha256: "b".repeat(64),
    });
    p = await command("approve-package", { id: p.id, version: p.version });
    expect(productionStage(p)).toBe(4);
    p = await command("schedule", {
      id: p.id,
      version: p.version,
      date: "2099-01-01",
      time: "12:00",
      timezone: "UTC",
    });
    const captionChange = await command("save", {
      id: p.id,
      version: p.version,
      input: { ...p.input, caption: "New caption" },
    });
    expect(captionChange.schedule).toBeNull();
    expect(captionChange.outputApproved).toBe(output.id);
    expect(captionChange.packageApproved).toBeNull();
    const storyChange = await command("save", {
      id: p.id,
      version: captionChange.version,
      input: { ...captionChange.input, story: "Changed edit" },
    });
    expect(storyChange.storyApproved).toBeNull();
    expect(storyChange.outputApproved).toBeNull();
    expect(storyChange.outputs).toHaveLength(1);
    expect(stageIssue(storyChange, 3)).not.toBeNull();
    await expect(
      command("approve-output", {
        id: p.id,
        version: storyChange.version,
        outputId: output.id,
      }),
    ).rejects.toThrow();
    const variant = await command("create", {
      format: "story",
      sourceId: storyChange.id,
    });
    expect(variant.id).not.toBe(storyChange.id);
    expect(variant.input.shots).toEqual(storyChange.input.shots);
    expect(variant.outputs).toEqual([]);
    expect(variant.storyApproved).toBeNull();
    expect(variant.input.format).toBe("story");
  });
});
describe("real production files", () => {
  it("builds a local handoff, imports a verified render, saves a real PNG and exports a complete bundle without modifying the source", async () => {
    const f = await setup(true);
    f.doc = await f.command("save", {
      id: f.doc.id,
      version: f.doc.version,
      input: { ...f.doc.input, referenceStyle: "checklist-instruction-fa" },
    });
    let p = await f.command("approve-story", {
      id: f.doc.id,
      version: f.doc.version,
    });
    const original = await readFile(f.file);
    const checksum = createHash("sha256").update(original).digest("hex");
    await f.catalog.request('studio',{action:'analysis-save',value:{schema:1,assetId:p.input.shots[0].assetId,sourceHash:checksum,createdAt:new Date().toISOString(),duration:2,engine:'ffmpeg-scenes-v1',model:null,sampleInterval:.5,cuts:[.5,1.5],samples:[{seconds:.5,thumbnail:'data:image/jpeg;base64,AAAA',description:'تصویر آزمایشی',tags:['تست']}],transcript:null}});
    await f.catalog.request('studio',{action:'analysis-captions',assetId:p.input.shots[0].assetId,srt:'1\n00:00:00,000 --> 00:00:00,800\nمتن آزمایشی\n'});
    const service = new ProductionService(
      f.store,
      f.catalog,
      () => path.resolve(".tools/runtime/ffmpeg/ffprobe.exe"),
      (folderId, assetId) => f.studio.location(folderId, assetId),
    );
    p = await service.prepare(p.id, p.version);
    expect(await readdir(p.handoff!.path)).toContain("build-in-resolve.lua");
    const plan = JSON.parse(
      await readFile(path.join(p.handoff!.path, "edit-plan.json"), "utf8"),
    );
    expect(plan.sources[0].sha256).toBe(checksum);
    expect(plan.sources[0].analysis.cuts).toEqual([.5]);
    expect(plan.sources[0].analysis.samples[0].suggestedTags).toEqual(['تست']);
    expect(plan.sources[0].analysis.samples[0].thumbnail).toBeUndefined();
    expect(plan.sources[0].analysis.captions.timebase).toBe('full-source-seconds');
    const job = JSON.parse(
      await readFile(path.join(p.handoff!.path, "director-job.json"), "utf8"),
    );
    expect(job.styleRecipe.id).toBe("checklist-instruction-fa");
    expect(job.editorialRevision).toBe(p.revision);
    expect(job.execution.autoDispatch).toBe(false);
    expect(job.input.shots[0].outSeconds).toBe(1);
    expect(job.durationNotice).not.toBeNull();
    expect(await service.directorPrompt(p.id, p.version)).toContain(
      path.join(p.handoff!.path, "DIRECTOR_REQUEST.md"),
    );
    expect(await service.directorPrompt(p.id, p.version)).toContain(
      "$cutora-director",
    );
    const request = await readFile(
      path.join(p.handoff!.path, "DIRECTOR_REQUEST.md"),
      "utf8",
    );
    expect(request).toContain("کارت شماره‌دار");
    p = await service.importOutput(p.id, p.version, f.file);
    expect(p.outputs[0].sha256).toBe(checksum);
    p = await f.command("approve-output", {
      id: p.id,
      version: p.version,
      outputId: p.outputs[0].id,
    });
    const png = await service.frame(p.id, p.outputs[0].id, 0.5);
    expect(png).toMatch(/^data:image\/png;base64,/);
    await expect(service.frame(p.id, p.outputs[0].id, 99)).rejects.toThrow();
    p = await f.command("save", {
      id: p.id,
      version: p.version,
      input: {
        ...p.input,
        caption: "Actual caption",
        coverTitle: "Synthetic cover",
      },
    });
    p = await service.saveCover(p.id, p.version, p.outputs[0].id, png);
    p = await f.command("approve-package", { id: p.id, version: p.version });
    const dir = await service.export(p.id, p.version);
    expect(await readdir(dir)).toEqual(
      expect.arrayContaining([
        "media.mp4",
        "cover.png",
        "caption.txt",
        "title.txt",
        "COMPLETE.json",
      ]),
    );
    expect(await readFile(path.join(dir, "media.mp4"))).toEqual(original);
    expect(await readFile(f.file)).toEqual(original);
    await writeFile(p.outputs[0].path, "changed derivative");
    await expect(service.export(p.id, p.version)).rejects.toThrow();
    expect(await readFile(f.file)).toEqual(original);
    p = await f.command("save", {
      id: p.id,
      version: p.version,
      input: { ...p.input, referenceStyle: "kinetic-neon-persian" },
    });
    await expect(service.directorPrompt(p.id, p.version)).rejects.toThrow();
  }, 90000);
  it("rejects a changed original instead of handing off stale catalog references", async () => {
    const f = await setup(true);
    const p = await f.command("approve-story", {
      id: f.doc.id,
      version: f.doc.version,
    });
    const service = new ProductionService(
      f.store,
      f.catalog,
      () => path.resolve(".tools/runtime/ffmpeg/ffprobe.exe"),
      (folderId, assetId) => f.studio.location(folderId, assetId),
    );
    await writeFile(f.file, "changed synthetic original");
    await expect(service.prepare(p.id, p.version)).rejects.toThrow();
    expect((await f.command("get", { id: p.id })).handoff).toBeNull();
  }, 90000);
  it("cancels a real derivative copy and recovers interrupted jobs as needs-review", async () => {
    const f = await setup(true);
    const p = await f.command("approve-story", {
      id: f.doc.id,
      version: f.doc.version,
    });
    let service: ProductionService;
    service = new ProductionService(
      f.store,
      f.catalog,
      () => path.resolve(".tools/runtime/ffmpeg/ffprobe.exe"),
      (folderId, assetId) => f.studio.location(folderId, assetId),
      (progress) => {
        if (progress.phase === "copying" && progress.bytesDone > 0)
          service.cancel(p.id);
      },
    );
    const original = await readFile(f.file);
    await expect(
      service.importOutput(p.id, p.version, f.file),
    ).rejects.toThrow();
    expect((await f.command("get", { id: p.id })).outputs).toHaveLength(0);
    expect(await readFile(f.file)).toEqual(original);
    expect((await service.jobs())[0].phase).toBe("cancelled");
    await f.catalog.request("studio", {
      action: "operation-save",
      id: p.id,
      kind: "production",
      state: "pending",
      body: {
        id: p.id,
        title: "Synthetic interrupted operation",
        phase: "copying",
        bytesDone: 12,
        totalBytes: 100,
        filesDone: 0,
        filesTotal: 1,
      },
    });
    const restarted = new ProductionService(
      f.store,
      f.catalog,
      () => null,
      (folderId, assetId) => f.studio.location(folderId, assetId),
    );
    expect((await restarted.jobs())[0]).toMatchObject({
      phase: "needs-review",
      kind: "production",
      bytesDone: 12,
    });
  }, 90000);
});
