/**
 * Worker thread that reads MED files (bundled as dist/medWorker.js). Converting a large
 * mesh takes seconds; running it here keeps the extension host responsive, as the
 * Python subprocess did before.
 */
import { parentPort } from 'worker_threads';
import { readMedFile } from './medFile';
import { meshGroups, writeObjFile } from './meshToObj';
import type { MedRequest, MedResponse } from './medClient';

parentPort!.on('message', async (req: MedRequest) => {
  let res: MedResponse;
  try {
    const mesh = await readMedFile(req.med);
    if (req.kind === 'obj') {
      writeObjFile(mesh, req.obj);
      res = { ok: true };
    } else {
      res = { ok: true, groups: meshGroups(mesh) };
    }
  } catch (err) {
    res = { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
  parentPort!.postMessage(res);
});
