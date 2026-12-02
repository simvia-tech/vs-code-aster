/**
 * Runs MED file work in a worker thread (dist/medWorker.js), one worker per request.
 * Kept free of h5wasm so the extension bundle does not carry it; only the worker does.
 */
import * as path from 'path';
import { Worker } from 'worker_threads';
import type { MeshGroupsPayload } from './meshToObj';

export type MedRequest =
  { kind: 'obj'; med: string; obj: string } | { kind: 'groups'; med: string };

export type MedResponse = { ok: true; groups?: MeshGroupsPayload } | { ok: false; error: string };

function run(req: MedRequest): Promise<MedResponse> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(path.join(__dirname, 'medWorker.js'));
    worker.once('message', (res: MedResponse) => {
      void worker.terminate();
      resolve(res);
    });
    worker.once('error', (err) => {
      void worker.terminate();
      reject(err);
    });
    worker.postMessage(req);
  });
}

/** Converts a MED file to the viewer's .obj, written to `obj`. */
export async function convertMedToObj(med: string, obj: string): Promise<void> {
  const res = await run({ kind: 'obj', med, obj });
  if (!res.ok) {
    throw new Error(res.error);
  }
}

/** Group names of a MED file by kind, for the study generator. */
export async function readMeshGroups(med: string): Promise<MeshGroupsPayload> {
  const res = await run({ kind: 'groups', med });
  if (!res.ok) {
    throw new Error(res.error);
  }
  return res.groups!;
}
