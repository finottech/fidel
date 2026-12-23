// The Fidel editor extension. It uses the same code as the language itself (copied into core/),
// works offline, and never runs a program unless you press Run in a folder you trust.
const path = require('node:path');
const vscode = require('vscode');

exports.activate = async (context) => {
  const [{ KEYWORDS, BUILTINS, FidelError }, { lex, detect, translate }, { parse }, { generate }, { format }, { SIGNATURES }] =
    await Promise.all(['languages', 'lexer', 'parser', 'compiler', 'formatter', 'signatures'].map((f) => import(`./core/${f}.mjs`)));
  const on = (...d) => context.subscriptions.push(...d);
  const whole = (doc) => doc.validateRange(new vscode.Range(0, 0, doc.lineCount, 0));
  const language = (doc) => { const w = vscode.workspace.getConfiguration('fidel').get('words'); return w === 'auto' ? detect(doc.getText()) : w; };

  // Mistakes, a moment after you stop typing
  const problems = vscode.languages.createDiagnosticCollection('fidel'), timers = new Map();
  const check = (doc) => {
    if (doc.languageId !== 'fidel') return;
    try { generate(parse(doc.getText())); problems.delete(doc.uri); }
    catch (e) {
      if (!(e instanceof FidelError)) throw e;
      const line = doc.lineAt(Math.min(Math.max(e.line - 1, 0), doc.lineCount - 1));
      const d = new vscode.Diagnostic(new vscode.Range(line.lineNumber, line.firstNonWhitespaceCharacterIndex, line.lineNumber, line.text.length), e.text(language(doc)));
      d.source = 'Fidel'; d.code = e.code;
      problems.set(doc.uri, [d]);
    }
  };
  const soon = (doc) => { const key = doc.uri.toString(); clearTimeout(timers.get(key)); timers.set(key, setTimeout(() => { timers.delete(key); if (!doc.isClosed) check(doc); }, 300)); };
  on(problems, vscode.workspace.onDidOpenTextDocument(check), vscode.workspace.onDidChangeTextDocument((e) => e.document.languageId === 'fidel' && soon(e.document)),
    vscode.workspace.onDidCloseTextDocument((d) => problems.delete(d.uri)));
  vscode.workspace.textDocuments.forEach(check);

  // Tidy layout. A program with a mistake is left as it is; the mistake is already underlined.
  on(vscode.languages.registerDocumentFormattingEditProvider('fidel', {
    provideDocumentFormattingEdits(doc) {
      let tidy;
      try { tidy = format(doc.getText()); } catch (e) { if (e instanceof FidelError) return []; throw e; }
      return tidy === doc.getText() ? [] : [vscode.TextEdit.replace(whole(doc), tidy)];
    },
  }));

  // Suggestions. In an Amharic file you can type "print" and get አሳይ.
  const words = [...Object.entries(KEYWORDS).map(([k, w]) => [k, w, false]), ...Object.entries(BUILTINS).map(([k, w]) => [k, w, true])];
  on(vscode.languages.registerCompletionItemProvider('fidel', {
    provideCompletionItems(doc, position) {
      const range = doc.getWordRangeAtPosition(position);
      const before = doc.lineAt(position).text.slice(0, range?.start.character ?? position.character);
      if (/\.\s*$/.test(before)) return [];
      const am = language(doc) === 'am';
      return words.flatMap(([key, [en, amharic], builtin]) => (am ? [amharic, en] : [en]).map((typed) => {
        const item = new vscode.CompletionItem({ label: am ? amharic : en, description: am ? en : amharic }, vscode.CompletionItemKind[builtin ? 'Function' : 'Keyword']);
        item.filterText = typed;
        item.insertText = am ? amharic : en;
        if (builtin) item.detail = `${item.insertText}(${SIGNATURES[key]})`;
        return item;
      }));
    },
  }));

  // Point at a word to see it in the other language
  on(vscode.languages.registerHoverProvider('fidel', {
    provideHover(doc, position) {
      const at = doc.offsetAt(position);
      let t;
      try { t = lex(doc.getText()).find((x) => x.start <= at && at < x.end && (x.type === 'kw' || x.type === 'builtin')); } catch { return null; }
      if (!t) return null;
      const [en, ...amharic] = (t.type === 'kw' ? KEYWORDS : BUILTINS)[t.value];
      const text = new vscode.MarkdownString().appendMarkdown(`**${en}** · **${amharic.join(' / ')}**`);
      if (t.type === 'builtin') text.appendCodeblock(`${t.raw}(${SIGNATURES[t.value]})`, 'fidel');
      return new vscode.Hover(text, new vscode.Range(doc.positionAt(t.start), doc.positionAt(t.end)));
    },
  }));

  const toLanguage = (lang) => async () => {
    const editor = vscode.window.activeTextEditor;
    if (editor?.document.languageId !== 'fidel') return;
    try { const text = translate(editor.document.getText(), lang); await editor.edit((b) => b.replace(whole(editor.document), text)); }
    catch (e) { if (!(e instanceof FidelError)) throw e; vscode.window.showErrorMessage(e.format(lang)); }
  };
  on(vscode.commands.registerCommand('fidel.toAmharic', toLanguage('am')), vscode.commands.registerCommand('fidel.toEnglish', toLanguage('en')));

  // Where the fidel program is. Asked once, then remembered.
  const findFidel = async () => {
    const settings = vscode.workspace.getConfiguration('fidel');
    if (settings.get('path')) return settings.get('path');
    const picked = await vscode.window.showOpenDialog({ title: 'Choose the "fidel" program', openLabel: 'Use this', canSelectMany: false });
    if (!picked) return undefined;
    await settings.update('path', picked[0].fsPath, vscode.ConfigurationTarget.Global);
    return picked[0].fsPath;
  };
  // The open file, saved and ready to start, or undefined.
  const readyFile = async () => {
    const doc = vscode.window.activeTextEditor?.document;
    if (doc?.languageId !== 'fidel' || !vscode.workspace.isTrusted) return undefined;
    if (doc.isUntitled || doc.uri.scheme !== 'file') { vscode.window.showInformationMessage('Save the file first. · መጀመሪያ ፋይሉን ያስቀምጡ።'); return undefined; }
    await doc.save();
    return doc.uri.fsPath;
  };

  // Programs are started directly, not through a shell, so an odd file name cannot become a command.
  on(vscode.commands.registerCommand('fidel.run', async () => {
    const file = await readyFile(), program = file && await findFidel();
    if (!program) return;
    const task = new vscode.Task({ type: 'process' }, vscode.TaskScope.Workspace, 'Run', 'Fidel', new vscode.ProcessExecution(program, [file]));
    task.presentationOptions = { clear: true };
    await vscode.tasks.executeTask(task);
  }));

  on(vscode.commands.registerCommand('fidel.debug', async () => {
    const file = await readyFile();
    if (file) await vscode.debug.startDebugging(vscode.workspace.getWorkspaceFolder(vscode.Uri.file(file)), { type: 'fidel', request: 'launch', name: 'Fidel', program: file });
  }));
  on(vscode.debug.registerDebugConfigurationProvider('fidel', {
    // Pressing F5 with no launch.json debugs the open file.
    resolveDebugConfiguration: (folder, config) => (config.type || config.request || config.name ? config : { type: 'fidel', request: 'launch', name: 'Fidel', program: '${file}' }),
    async resolveDebugConfigurationWithSubstitutedVariables(folder, config) {
      if (!vscode.workspace.isTrusted) return undefined;
      return (await findFidel()) ? config : undefined;
    },
  }));
  on(vscode.debug.registerDebugAdapterDescriptorFactory('fidel', {
    createDebugAdapterDescriptor({ configuration: c, workspaceFolder }) {
      const options = Array.isArray(c.options) ? c.options.map(String) : [];
      return new vscode.DebugAdapterExecutable(vscode.workspace.getConfiguration('fidel').get('path'), ['debug', '--editor', ...options], { cwd: workspaceFolder?.uri.fsPath ?? path.dirname(c.program) });
    },
  }));
};
