<script lang="ts">
  import { onMount } from 'svelte';
  import Header from '../../../shared/components/Header.svelte';
  import FieldRow from './FieldRow.svelte';
  import FileSection from './FileSection.svelte';
  import SubmitBar from '../../../shared/components/SubmitBar.svelte';
  import Dropdown from '../../../shared/components/ui/Dropdown.svelte';
  import {
    DEFAULT_UNITS,
    getNextAvailableUnit,
    isInteger,
    newRowId,
    fileLineHeadFlag,
    type FileDescriptor,
    type FormData,
  } from '../lib/types';

  interface VsCodeApi {
    postMessage(msg: unknown): void;
    getState(): unknown;
    setState(state: unknown): void;
  }

  let vscode: VsCodeApi | undefined;
  try {
    vscode = (window as unknown as { acquireVsCodeApi: () => VsCodeApi }).acquireVsCodeApi();
  } catch (e) {
    console.error('acquireVsCodeApi failed', e);
  }

  const INTEGER_PARAMS = new Set([
    'time_limit',
    'memory_limit',
    'max_base',
    'ncpus',
    'mpi_nbcpu',
    'mpi_nbnoeud',
  ]);
  const OPTIONAL_PARAMS = new Set(['max_base', 'testlist', 'expected_diag']);

  let formData = $state<FormData>({
    name: 'simvia',
    parameters: {
      time_limit: '300',
      memory_limit: '1024',
      max_base: '',
      ncpus: '1',
      mpi_nbcpu: '1',
      mpi_nbnoeud: '1',
      testlist: '',
      expected_diag: '',
    },
    otherParameters: [],
    inputFiles: [],
    outputFiles: [],
    extraLines: '',
  });

  const TESTLIST_CONCURRENCY = ['sequential', 'parallel'] as const;
  const TESTLIST_CATEGORY = ['verification', 'validation'] as const;
  type Concurrency = (typeof TESTLIST_CONCURRENCY)[number] | '';
  type Category = (typeof TESTLIST_CATEGORY)[number] | '';

  function parseTestlist(raw: string): {
    concurrency: Concurrency;
    category: Category;
    projects: string;
  } {
    let concurrency: Concurrency = '';
    let category: Category = '';
    const projects: string[] = [];
    for (const token of raw.trim().split(/\s+/).filter(Boolean)) {
      if ((TESTLIST_CONCURRENCY as readonly string[]).includes(token)) {
        concurrency = token as Concurrency;
      } else if ((TESTLIST_CATEGORY as readonly string[]).includes(token)) {
        category = token as Category;
      } else {
        projects.push(token);
      }
    }
    return { concurrency, category, projects: projects.join(' ') };
  }

  function serializeTestlist(
    concurrency: Concurrency,
    category: Category,
    projects: string
  ): string {
    const parts: string[] = [];
    if (concurrency) parts.push(concurrency);
    if (category) parts.push(category);
    const trimmedProjects = projects.trim();
    if (category === 'validation' && trimmedProjects) {
      parts.push(trimmedProjects);
    }
    return parts.join(' ');
  }

  let testlist = $state(parseTestlist(''));

  $effect(() => {
    const next = serializeTestlist(testlist.concurrency, testlist.category, testlist.projects);
    if (next !== formData.parameters.testlist) {
      formData.parameters.testlist = next;
    }
  });

  let suggestionsFor = $state<Record<string, string[]>>({});
  let lastQueriedId: string | null = null;

  // resources resolved by the extension (injected via message)
  let simviaLogoUrl = $state('');
  let simviaLogoDarkUrl = $state('');
  let asterLogoUrl = $state('');
  let asterLogoDarkUrl = $state('');
  let mode = $state<'create' | 'edit'>('create');
  let originalName = $state('');
  // Mirrors the vs-code-aster.exportAutoComments setting.
  let autoComments = $state(true);

  function setAutoComments(value: boolean) {
    autoComments = value;
    vscode?.postMessage({ command: 'setAutoComments', value });
  }

  function isEmptyFile(f: FileDescriptor): boolean {
    return f.type.trim() === '' && f.name.trim() === '';
  }

  let errorFor = $derived.by(() => {
    const errors: Record<string, string> = {};

    if (formData.name.trim() === '') {
      errors['envName'] = 'The export file name is required.';
    }

    for (const [key, value] of Object.entries(formData.parameters)) {
      if (!INTEGER_PARAMS.has(key)) {
        continue;
      }
      if (OPTIONAL_PARAMS.has(key) && value.trim() === '') {
        continue;
      }
      if (!isInteger(value)) {
        errors[key] = `"${key}" must be a whole number.`;
      }
    }

    (formData.otherParameters ?? []).forEach((p, idx) => {
      const name = p.name.trim();
      const value = p.value.trim();
      if (name === '' && value === '') {
        return;
      }
      const prefix = `Other parameter #${idx + 1}`;
      if (name === '' || /\s/.test(name)) {
        errors[`pname-${p.id}`] = `${prefix}: enter a name without spaces.`;
      } else if (name in formData.parameters) {
        errors[`pname-${p.id}`] = `${prefix}: "${name}" has its own field above.`;
      } else if (value === '') {
        errors[`pvalue-${p.id}`] = `${prefix}: value is required.`;
      }
    });

    const checkFiles = (files: FileDescriptor[], label: 'Input' | 'Output') => {
      files.forEach((f, idx) => {
        if (isEmptyFile(f)) {
          return;
        }
        const prefix = `${label} file #${idx + 1}`;
        const trimmedName = f.name.trim();
        const dotIdx = trimmedName.lastIndexOf('.');
        const base = dotIdx >= 0 ? trimmedName.slice(0, dotIdx) : trimmedName;
        const ext = dotIdx >= 0 ? trimmedName.slice(dotIdx + 1) : '';
        if (!f.type.trim()) {
          errors[`type-${f.id}`] = `${prefix}: file type is required.`;
        }
        if (!base) {
          errors[`name-${f.id}`] = `${prefix}: file name is required.`;
        }
        // R lines name directories (base, repe...), which have no extension.
        const isDirectory = fileLineHeadFlag(f, label === 'Output')[0] === 'R';
        if (!ext && !isDirectory) {
          errors[`ext-${f.id}`] = `${prefix}: file extension is required.`;
        }
        if (!isInteger(f.unit)) {
          errors[`unit-${f.id}`] = `${prefix}: unit must be a whole number.`;
        }
      });
    };
    checkFiles(formData.inputFiles, 'Input');
    checkFiles(formData.outputFiles, 'Output');

    return errors;
  });

  let formErrors = $derived.by(() => {
    const out: string[] = [];
    const hasComm = formData.inputFiles.some((f) => !isEmptyFile(f) && f.type === 'comm');
    if (!hasComm) {
      out.push('At least one comm input file is required.');
    }
    return out;
  });

  let allErrors = $derived<{ targetId?: string; message: string }[]>([
    ...Object.entries(errorFor).map(([targetId, message]) => ({ targetId, message })),
    ...formErrors.map((message) => ({ message })),
  ]);

  function focusTarget(id: string) {
    const el = document.getElementById(id);
    if (!el) {
      return;
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    (el as HTMLElement).focus({ preventScroll: true });
  }

  let warnings = $derived.by(() => {
    const out: { targetId?: string; message: string }[] = [];

    if (
      mode === 'edit' &&
      originalName &&
      formData.name.trim() &&
      formData.name.trim() !== originalName
    ) {
      out.push({
        targetId: 'envName',
        message: `Saving will rename ${originalName}.export to ${formData.name.trim()}.export. The original file will be deleted.`,
      });
    }

    const meshTypes = new Set(['mmed', 'mail', 'msh']);
    const hasMesh = [...formData.inputFiles, ...formData.outputFiles].some(
      (f) => !isEmptyFile(f) && meshTypes.has(f.type)
    );
    if (!hasMesh) {
      out.push({
        targetId: 'add-input',
        message: 'No mesh file is set (mmed, mail, or msh).',
      });
    }

    const hasRmed = formData.outputFiles.some((f) => !isEmptyFile(f) && f.type === 'rmed');
    if (!hasRmed) {
      out.push({
        targetId: 'add-output',
        message: 'No rmed output file is set.',
      });
    }

    const byUnit = new Map<string, { names: string[]; firstId: string }>();
    for (const f of [...formData.inputFiles, ...formData.outputFiles]) {
      if (isEmptyFile(f)) {
        continue;
      }
      if (!isInteger(f.unit)) {
        continue;
      }
      const unitStr = String(f.unit).trim();
      if (unitStr === '0') {
        continue;
      }
      const label = f.name.trim() || `(unnamed ${f.type || 'file'})`;
      const existing = byUnit.get(unitStr);
      if (existing) {
        existing.names.push(label);
      } else {
        byUnit.set(unitStr, { names: [label], firstId: f.id });
      }
    }
    for (const [unit, { names, firstId }] of byUnit) {
      if (names.length > 1) {
        out.push({
          targetId: `unit-${firstId}`,
          message: `Multiple files share unit ${unit}: ${names.join(', ')}`,
        });
      }
    }
    return out;
  });

  let isValid = $derived(Object.keys(errorFor).length === 0 && formErrors.length === 0);

  function makeFile(type = ''): FileDescriptor {
    const unit = type
      ? getNextAvailableUnit(type, [...formData.inputFiles, ...formData.outputFiles])
      : '0';
    return { id: newRowId(), type, name: '', unit };
  }

  function addParam() {
    (formData.otherParameters ??= []).push({ id: newRowId('param'), name: '', value: '' });
  }
  function removeParam(id: string) {
    formData.otherParameters = (formData.otherParameters ?? []).filter((p) => p.id !== id);
  }

  function addInput() {
    formData.inputFiles.push(makeFile());
  }
  function addOutput() {
    formData.outputFiles.push(makeFile());
  }

  function removeFile(id: string) {
    let idx = formData.inputFiles.findIndex((f) => f.id === id);
    if (idx >= 0) {
      formData.inputFiles.splice(idx, 1);
    } else {
      idx = formData.outputFiles.findIndex((f) => f.id === id);
      if (idx >= 0) {
        formData.outputFiles.splice(idx, 1);
      }
    }
    delete suggestionsFor[id];
  }

  function handleAutocompleteQuery(id: string, value: string, type: string) {
    lastQueriedId = id;
    vscode?.postMessage({ command: 'autocomplete', value, type });
  }

  function handleAutocompleteFocus(id: string | null) {
    if (id === null && lastQueriedId) {
      suggestionsFor[lastQueriedId] = [];
    }
  }

  function submit() {
    if (!isValid) {
      const first = Object.keys(errorFor)[0];
      document.getElementById(first)?.focus();
      return;
    }
    const lines: string[] = [];
    lines.push(`${formData.name.trim()}.export`);
    for (const [key, value] of Object.entries(formData.parameters)) {
      const trimmed = value.trim();
      if (OPTIONAL_PARAMS.has(key) && trimmed === '') {
        continue;
      }
      lines.push(`P ${key} ${trimmed}`);
    }
    for (const p of formData.otherParameters ?? []) {
      if (p.name.trim() !== '') {
        lines.push(`P ${p.name.trim()} ${p.value.trim()}`);
      }
    }
    lines.push(...(formData.extraLines ?? '').split('\n').filter((l) => l.trim() !== ''));
    for (const f of formData.inputFiles) {
      if (isEmptyFile(f)) {
        continue;
      }
      const [head, status] = fileLineHeadFlag(f, false);
      lines.push(`${head} ${f.type} ${f.name.trim()} ${status} ${f.unit.trim()}`);
    }
    for (const f of formData.outputFiles) {
      if (isEmptyFile(f)) {
        continue;
      }
      const [head, status] = fileLineHeadFlag(f, true);
      lines.push(`${head} ${f.type} ${f.name.trim()} ${status} ${f.unit.trim()}`);
    }
    vscode?.postMessage({ command: 'result', value: lines.join('\n'), autoComments });
  }

  function cancel() {
    vscode?.postMessage({ command: 'cancel' });
  }

  function scrollTo(id: string) {
    const el = document.getElementById(id);
    if (!el) {
      return;
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  let initialized = false;
  let loadedFromState = false;

  onMount(() => {
    const saved = vscode?.getState() as { formData?: FormData } | undefined;
    if (saved?.formData) {
      Object.assign(formData, saved.formData);
      testlist = parseTestlist(formData.parameters.testlist ?? '');
      loadedFromState = true;
    } else {
      formData.inputFiles.push({
        id: newRowId(),
        type: 'comm',
        name: 'simvia.comm',
        unit: DEFAULT_UNITS.comm,
      });
      formData.inputFiles.push({
        id: newRowId(),
        type: 'mmed',
        name: 'simvia.mmed',
        unit: DEFAULT_UNITS.mmed,
      });
      formData.outputFiles.push({
        id: newRowId(),
        type: 'rmed',
        name: 'simvia.rmed',
        unit: DEFAULT_UNITS.rmed,
      });
    }

    window.addEventListener('message', handleMessage);
    vscode?.postMessage({ command: 'ready' });
    initialized = true;

    return () => window.removeEventListener('message', handleMessage);
  });

  $effect(() => {
    if (!initialized) {
      return;
    }
    vscode?.setState({ formData: $state.snapshot(formData) });
  });

  $effect(() => {
    if (!initialized) {
      return;
    }
    vscode?.postMessage({ command: 'titleChange', name: formData.name.trim() });
  });

  function handleMessage(event: MessageEvent) {
    const message = event.data;
    if (!message || typeof message !== 'object') {
      return;
    }

    switch (message.command) {
      case 'assets': {
        simviaLogoUrl = message.simviaLogoUrl ?? '';
        simviaLogoDarkUrl = message.simviaLogoDarkUrl ?? '';
        asterLogoUrl = message.asterLogoUrl ?? '';
        asterLogoDarkUrl = message.asterLogoDarkUrl ?? '';
        if (message.mode === 'edit' || message.mode === 'create') {
          mode = message.mode;
        }
        if (typeof message.originalName === 'string') {
          originalName = message.originalName;
        }
        if (typeof message.autoComments === 'boolean') {
          autoComments = message.autoComments;
        }
        break;
      }
      case 'exportFileAlreadyDefined': {
        if (!loadedFromState) {
          applyExportFile(message.formData);
        }
        break;
      }
      case 'autocompleteResult': {
        if (lastQueriedId) {
          suggestionsFor[lastQueriedId] = message.suggestions ?? [];
        }
        break;
      }
      case 'autocompleteFailed': {
        if (lastQueriedId) {
          suggestionsFor[lastQueriedId] = [];
        }
        break;
      }
    }
  }

  function applyExportFile(data: {
    name: string;
    parameters: Record<string, string>;
    inputFiles: Array<Omit<FileDescriptor, 'id'>>;
    outputFiles: Array<Omit<FileDescriptor, 'id'>>;
    otherParameters?: Array<{ name: string; value: string }>;
    extraLines?: string;
  }) {
    formData.otherParameters = (data.otherParameters ?? []).map((p) => ({
      id: newRowId('param'),
      name: p.name,
      value: p.value,
    }));
    formData.extraLines = data.extraLines ?? '';
    if (data.name) {
      formData.name = data.name.replace(/\.export$/i, '');
    }
    if (data.parameters) {
      const params = formData.parameters as unknown as Record<string, string>;
      for (const key of Object.keys(params)) {
        const v = data.parameters[key];
        if (v !== undefined && v !== '') {
          params[key] = v;
        }
      }
      testlist = parseTestlist(formData.parameters.testlist);
    }
    if (
      (data.inputFiles && data.inputFiles.length > 0) ||
      (data.outputFiles && data.outputFiles.length > 0)
    ) {
      formData.inputFiles = (data.inputFiles ?? []).map((f) => ({
        id: newRowId(),
        type: f.type,
        name: f.name,
        unit: String(f.unit),
        source: f.source,
      }));
      formData.outputFiles = (data.outputFiles ?? []).map((f) => ({
        id: newRowId(),
        type: f.type,
        name: f.name,
        unit: String(f.unit),
        source: f.source,
      }));
    }
  }
</script>

<main class="max-w-3xl mx-auto p-8 bg-ui-bg text-ui-fg min-h-screen flex flex-col">
  <Header
    title={mode === 'edit' ? 'Edit an export file' : 'Create a new export file'}
    {simviaLogoUrl}
    {simviaLogoDarkUrl}
    {asterLogoUrl}
    {asterLogoDarkUrl}
  />

  <div class="mb-6">
    <FieldRow
      id="envName"
      label="File name"
      accent
      suffix=".export"
      bind:value={formData.name}
      error={errorFor['envName']}
    />
  </div>

  <div class="grid grid-cols-2 gap-x-6 gap-y-2 mt-2">
    <FieldRow
      id="time_limit"
      label="Time Limit"
      kind="int"
      bind:value={formData.parameters.time_limit}
      error={errorFor['time_limit']}
    />
    <FieldRow
      id="ncpus"
      label="NCPUs"
      kind="int"
      bind:value={formData.parameters.ncpus}
      error={errorFor['ncpus']}
    />
    <FieldRow
      id="memory_limit"
      label="Memory Limit"
      kind="int"
      bind:value={formData.parameters.memory_limit}
      error={errorFor['memory_limit']}
    />
    <FieldRow
      id="mpi_nbcpu"
      label="MPI NBCPU"
      kind="int"
      bind:value={formData.parameters.mpi_nbcpu}
      error={errorFor['mpi_nbcpu']}
    />
    <FieldRow
      id="max_base"
      label="Max Base (Mo)"
      kind="int"
      optional
      placeholder="optional"
      bind:value={formData.parameters.max_base}
      error={errorFor['max_base']}
    />
    <FieldRow
      id="mpi_nbnoeud"
      label="MPI NBNOEUD"
      kind="int"
      bind:value={formData.parameters.mpi_nbnoeud}
      error={errorFor['mpi_nbnoeud']}
    />
  </div>

  <div class="mt-2 flex flex-col gap-2">
    <div class="flex items-center gap-3">
      <span class="w-40 shrink-0 text-sm font-semibold text-ui-text-secondary select-none">
        Test list
      </span>
      <div class="flex-1 flex items-center gap-2 min-w-0">
        <Dropdown
          options={[
            { value: '', label: '—' },
            ...TESTLIST_CONCURRENCY.map((v) => ({ value: v, label: v })),
          ]}
          value={testlist.concurrency || null}
          onSelect={(v) => (testlist.concurrency = v as Concurrency)}
        >
          <button
            type="button"
            class="flex items-center gap-1 bg-ui-input-bg border border-ui-input-border rounded-sm px-2 py-1 text-sm cursor-pointer focus:border-ui-focus focus:outline-none w-32 justify-between {testlist.concurrency
              ? 'text-ui-input-fg'
              : 'text-ui-text-muted italic'}"
            aria-label="Test concurrency"
          >
            <span>{testlist.concurrency || 'concurrency'}</span>
            <svg width="8" height="8" viewBox="0 0 8 8" fill="currentColor" aria-hidden="true">
              <path d="M1 2.5 L4 5.5 L7 2.5 Z" />
            </svg>
          </button>
        </Dropdown>
        <Dropdown
          options={[
            { value: '', label: '—' },
            ...TESTLIST_CATEGORY.map((v) => ({ value: v, label: v })),
          ]}
          value={testlist.category || null}
          onSelect={(v) => (testlist.category = v as Category)}
        >
          <button
            type="button"
            class="flex items-center gap-1 bg-ui-input-bg border border-ui-input-border rounded-sm px-2 py-1 text-sm cursor-pointer focus:border-ui-focus focus:outline-none w-32 justify-between {testlist.category
              ? 'text-ui-input-fg'
              : 'text-ui-text-muted italic'}"
            aria-label="Test category"
          >
            <span>{testlist.category || 'category'}</span>
            <svg width="8" height="8" viewBox="0 0 8 8" fill="currentColor" aria-hidden="true">
              <path d="M1 2.5 L4 5.5 L7 2.5 Z" />
            </svg>
          </button>
        </Dropdown>
        <input
          id="testlist_projects"
          type="text"
          class="flex-1 min-w-0 bg-ui-input-bg border border-ui-input-border rounded-sm px-2 py-1 text-sm focus:border-ui-focus focus:outline-none {testlist.category ===
          'validation'
            ? 'text-ui-input-fg'
            : 'text-ui-text-muted cursor-not-allowed'}"
          placeholder={testlist.category === 'validation'
            ? 'project(s), e.g. code seism'
            : 'only for validation'}
          disabled={testlist.category !== 'validation'}
          bind:value={testlist.projects}
        />
      </div>
    </div>

    <FieldRow
      id="expected_diag"
      label="Expected diag"
      optional
      placeholder="optional, e.g. NOOK_TEST_RESU"
      bind:value={formData.parameters.expected_diag}
      error={errorFor['expected_diag']}
    />

    <label class="flex items-center gap-3 text-sm cursor-pointer">
      <span class="w-40 shrink-0 font-semibold text-ui-text-secondary select-none">
        Auto comments
      </span>
      <span class="flex items-center gap-2">
        <input
          id="autoComments"
          type="checkbox"
          class="cursor-pointer"
          checked={autoComments}
          onchange={(e) => setAutoComments(e.currentTarget.checked)}
        />
        <span class="text-ui-text-muted">
          Header and section comments (saved as a VS Code setting)
        </span>
      </span>
    </label>
  </div>

  <section class="mt-6">
    <h2 class="text-base font-semibold text-ui-text-primary mb-2">Other parameters</h2>
    <div class="flex flex-col gap-2">
      {#each formData.otherParameters ?? [] as p (p.id)}
        {@const rowErrors = [errorFor[`pname-${p.id}`], errorFor[`pvalue-${p.id}`]].filter(Boolean)}
        <div class="flex flex-col gap-1">
          <div class="flex items-center gap-2">
            <input
              id={`pname-${p.id}`}
              aria-label="Parameter name"
              type="text"
              class="w-48 shrink-0 bg-ui-input-bg border border-ui-input-border rounded-sm px-2 py-1 text-sm text-ui-input-fg focus:border-ui-focus focus:outline-none"
              class:input-warning={!!errorFor[`pname-${p.id}`]}
              placeholder="Name"
              bind:value={p.name}
            />
            <input
              id={`pvalue-${p.id}`}
              aria-label="Parameter value"
              type="text"
              class="flex-1 min-w-0 bg-ui-input-bg border border-ui-input-border rounded-sm px-2 py-1 text-sm text-ui-input-fg focus:border-ui-focus focus:outline-none"
              class:input-warning={!!errorFor[`pvalue-${p.id}`]}
              placeholder="Value"
              bind:value={p.value}
            />
            <button
              type="button"
              class="shrink-0 w-6 h-6 flex items-center justify-center rounded text-ui-text-muted hover:text-ui-fg hover:bg-ui-elem-hover cursor-pointer"
              aria-label="Remove parameter"
              onclick={() => removeParam(p.id)}
            >
              <svg
                width="10"
                height="10"
                viewBox="0 0 10 10"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                aria-hidden="true"
              >
                <path d="M2 2 L8 8 M8 2 L2 8" />
              </svg>
            </button>
          </div>
          {#if rowErrors.length > 0}
            <ul
              class="px-1 text-xs flex flex-col gap-0.5"
              style="color: var(--vscode-inputValidation-errorBorder, #d45858)"
            >
              {#each rowErrors as message}
                <li>{message}</li>
              {/each}
            </ul>
          {/if}
        </div>
      {/each}
    </div>
    <button
      id="add-param"
      type="button"
      class="w-full mt-3 flex items-center justify-center gap-1.5 py-1.5 rounded border border-dashed border-ui-border text-xs font-medium text-ui-text-secondary hover:text-ui-fg hover:bg-ui-elem hover:border-ui-text-muted cursor-pointer transition-colors"
      aria-label="Add parameter"
      onclick={addParam}
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 12 12"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M6 1.5 V10.5 M1.5 6 H10.5" />
      </svg>
      Add parameter
    </button>
  </section>

  <FileSection
    title="Input Files"
    kind="input"
    bind:files={formData.inputFiles}
    inputs={formData.inputFiles}
    outputs={formData.outputFiles}
    {suggestionsFor}
    {errorFor}
    onAdd={addInput}
    onAutocompleteQuery={handleAutocompleteQuery}
    onAutocompleteFocus={handleAutocompleteFocus}
    onRemove={removeFile}
  />

  <FileSection
    title="Output Files"
    kind="output"
    bind:files={formData.outputFiles}
    inputs={formData.inputFiles}
    outputs={formData.outputFiles}
    {suggestionsFor}
    {errorFor}
    onAdd={addOutput}
    onAutocompleteQuery={handleAutocompleteQuery}
    onAutocompleteFocus={handleAutocompleteFocus}
    onRemove={removeFile}
  />

  <div class="mt-6 flex flex-col gap-2">
    <label for="extraLines" class="text-sm font-semibold text-ui-text-secondary select-none">
      Other lines
    </label>
    <textarea
      id="extraLines"
      rows={Math.min(12, Math.max(3, (formData.extraLines ?? '').split('\n').length + 1))}
      class="w-full bg-ui-input-bg border border-ui-input-border rounded-sm px-2 py-1 text-sm font-mono text-ui-input-fg focus:border-ui-focus focus:outline-none"
      placeholder="Lines the form has no field for, e.g. A memjeveux 31250.0 or # comments"
      bind:value={formData.extraLines}></textarea>
  </div>

  {#if allErrors.length > 0}
    <div
      id="panel-errors"
      class="panel-errors mt-6 p-4 rounded border text-sm scroll-mt-8 scroll-mb-20"
      style="border-color: var(--vscode-inputValidation-errorBorder, #d45858); background: color-mix(in srgb, var(--vscode-inputValidation-errorBorder, #d45858) 12%, transparent); color: var(--vscode-inputValidation-errorBorder, #d45858)"
      role="alert"
    >
      <div class="font-semibold mb-3">
        {allErrors.length === 1 ? 'Error' : 'Errors'}
      </div>
      <ul class="flex flex-col gap-0.5">
        {#each allErrors as e}
          <li>
            <button
              type="button"
              class="panel-row w-full text-left flex items-start gap-2 py-1 px-2 -mx-1 rounded {e.targetId
                ? 'cursor-pointer'
                : 'cursor-default'}"
              disabled={!e.targetId}
              onclick={() => e.targetId && focusTarget(e.targetId)}
            >
              <svg
                class="shrink-0 mt-0.5"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{e.message}</span>
            </button>
          </li>
        {/each}
      </ul>
    </div>
  {/if}

  {#if warnings.length > 0}
    <div
      id="panel-warnings"
      class="panel-warnings mt-6 p-4 rounded border text-sm scroll-mt-8 scroll-mb-20"
      style="border-color: var(--vscode-editorWarning-foreground, #cca700); background: color-mix(in srgb, var(--vscode-editorWarning-foreground, #cca700) 10%, transparent); color: var(--vscode-editorWarning-foreground, #cca700)"
      role="alert"
    >
      <div class="font-semibold mb-3">
        {warnings.length === 1 ? 'Warning' : 'Warnings'}
      </div>
      <ul class="flex flex-col gap-0.5">
        {#each warnings as w}
          <li>
            <button
              type="button"
              class="panel-row w-full text-left flex items-start gap-2 py-1 px-2 -mx-1 rounded {w.targetId
                ? 'cursor-pointer'
                : 'cursor-default'}"
              disabled={!w.targetId}
              onclick={() => w.targetId && focusTarget(w.targetId)}
            >
              <svg
                class="shrink-0 mt-0.5"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path
                  d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"
                />
                <path d="M12 9v4" />
                <path d="M12 17h.01" />
              </svg>
              <span>{w.message}</span>
            </button>
          </li>
        {/each}
      </ul>
    </div>
  {/if}

  <div class="pb-8"></div>

  <SubmitBar
    canSubmit={isValid}
    submitLabel={mode === 'edit' ? 'Save' : 'Create'}
    errorCount={Object.keys(errorFor).length + formErrors.length}
    warningCount={warnings.length}
    onSubmit={submit}
    onCancel={cancel}
    onScrollToErrors={() => scrollTo('panel-errors')}
    onScrollToWarnings={() => scrollTo('panel-warnings')}
  />
</main>

<style>
  .panel-errors .panel-row:not(:disabled):hover {
    background: color-mix(
      in srgb,
      var(--vscode-inputValidation-errorBorder, #d45858) 18%,
      transparent
    );
  }
  .panel-warnings .panel-row:not(:disabled):hover {
    background: color-mix(
      in srgb,
      var(--vscode-editorWarning-foreground, #cca700) 18%,
      transparent
    );
  }
</style>
