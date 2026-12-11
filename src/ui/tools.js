// Aba "Recursos": alarmes, lembretes, timer/pomodoro, cronômetro, notas, tarefas e gerador de senhas.
// O mesmo código serve ao PC e ao Android; o que muda vem em `api`:
//   api.load() → dados; api.save(patch); api.timer(segundos, rótulo) / api.timerStop(); api.platform ('pc' | 'android')
//   api.systemAlarm?(alarme) → Android: cria o alarme no relógio do próprio celular (toca mesmo com o app fechado)
const NyxTools = (() => {
  const dayName = (d, f) => new Date(2024, 0, 7 + d).toLocaleDateString(LOC(), { weekday: f }); // 7/jan/2024 é domingo: nomes no idioma escolhido
  const pad = n => String(n).padStart(2, '0');
  const hms = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ':' + pad(m) : m) + ':' + pad(s % 60); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let timers = [];

  async function render(root, api) {
    timers.forEach(clearInterval); timers = [];
    let data = await api.load();
    const save = async patch => { Object.assign(data, patch); try { data = (await api.save(patch)) || data; } catch (e) { toast('Recursos', e.message); } };
    const card = (title, ic, ...kids) => h('div', { class: 'card rec' }, h('h3', { html: icon(ic, 16) + esc(NyxI18n.tr(title, SET?.lang || 'pt')) }), ...kids);
    const grid = h('div', { class: 'grid recs' });

    // ---- alarmes ----
    const alarmList = h('div', { class: 'list' });
    const paintAlarms = () => alarmList.replaceChildren(...(data.alarms.length ? data.alarms.map(a => h('div', { class: 'item a4' },
      h('b', { class: 'num', style: { fontSize: '22px' } }, a.time),
      h('div', { style: { minWidth: 0 } }, h('div', { class: 't ell' }, a.label || 'Alarme'), h('div', { class: 'd' }, a.days.length === 7 ? 'Todos os dias' : a.days.length ? a.days.map(d => dayName(d, 'short')).join(', ') : 'Uma vez')),
      api.platform === 'android' ? h('span', { class: 'pill' }, 'No relógio') : h('button', { class: 'switch', role: 'switch', 'aria-checked': String(a.on), 'aria-label': 'Ligar ou desligar', onclick: async e => { a.on = !a.on; e.currentTarget.setAttribute('aria-checked', String(a.on)); await save({ alarms: data.alarms }); } }),
      h('button', { class: 'btn sm ghost', title: 'Apagar', 'aria-label': 'Apagar alarme', html: icon('trash', 14), onclick: async () => { data.alarms = data.alarms.filter(x => x !== a); await save({ alarms: data.alarms }); paintAlarms(); } })))
      : [h('div', { class: 'muted' }, 'Nenhum alarme ainda.')]));
    const time = h('input', { class: 'field', type: 'time', value: '07:00', 'aria-label': 'Hora do alarme' });
    const label = h('input', { class: 'field', placeholder: 'Nome (ex.: Acordar)', maxlength: 60 });
    const daySel = new Set([1, 2, 3, 4, 5]);
    const days = h('div', { class: 'days' }, ...[0, 1, 2, 3, 4, 5, 6].map(i => { const b = h('button', { class: 'day' + (daySel.has(i) ? ' on' : ''), title: dayName(i, 'long'), 'aria-pressed': String(daySel.has(i)), translate: 'no' }, dayName(i, 'narrow').toUpperCase());
      b.onclick = () => { daySel.has(i) ? daySel.delete(i) : daySel.add(i); b.classList.toggle('on', daySel.has(i)); b.setAttribute('aria-pressed', String(daySel.has(i))); }; return b; }));
    const addAlarm = h('button', { class: 'btn pri', html: icon('plus', 15) + 'Adicionar', onclick: async () => {
      if (!/^\d\d:\d\d$/.test(time.value)) return toast('Alarme', 'Escolha a hora.');
      const a = { id: uid(), time: time.value, days: [...daySel].sort(), label: label.value.trim().slice(0, 60), on: true };
      if (api.systemAlarm) { try { await api.systemAlarm(a); } catch (e) { return toast('Alarme', e.message); } }
      data.alarms.push(a); await save({ alarms: data.alarms }); label.value = ''; paintAlarms(); toast('Alarme criado', a.time + (a.label ? ' · ' + a.label : ''));
    } });
    paintAlarms();
    grid.append(card('Alarmes', 'clock', h('div', { class: 'row wrap' }, time, label), days, h('div', { class: 'row' }, addAlarm,
      h('span', { class: 'muted', style: { fontSize: '12px' } }, api.platform === 'android' ? 'O alarme vai para o relógio do celular e toca mesmo com o Nyx fechado. Para mudar ou apagar, use o app Relógio.' : 'Toca com o PC ligado (não acorda o PC da suspensão). Sem dias marcados, toca uma vez.')), alarmList));

    // ---- lembretes ----
    const remList = h('div', { class: 'list' });
    const paintRem = () => remList.replaceChildren(...(data.reminders.filter(r => !r.done).length ? data.reminders.filter(r => !r.done).sort((a, b) => a.at - b.at).map(r => h('div', { class: 'item' },
      h('span', { html: icon('bell', 16) }), h('div', { style: { minWidth: 0 } }, h('div', { class: 't ell' }, r.text), h('div', { class: 'd' }, new Date(r.at).toLocaleString(LOC(), { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }))),
      h('button', { class: 'btn sm ghost', title: 'Apagar', 'aria-label': 'Apagar lembrete', html: icon('trash', 14), onclick: async () => { data.reminders = data.reminders.filter(x => x !== r); await save({ reminders: data.reminders }); paintRem(); } })))
      : [h('div', { class: 'muted' }, 'Nenhum lembrete pendente.')]));
    const when = h('input', { class: 'field', type: 'datetime-local', 'aria-label': 'Quando lembrar' });
    { const d = new Date(Date.now() + 3600e3); d.setSeconds(0, 0); when.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; }
    const what = h('input', { class: 'field', placeholder: 'Lembrar de…', maxlength: 200 });
    grid.append(card('Lembretes', 'bell', h('div', { class: 'row wrap' }, when, what, h('button', { class: 'btn pri', html: icon('plus', 15) + 'Lembrar', onclick: async () => {
      const at = new Date(when.value).getTime(); if (!what.value.trim()) return toast('Lembrete', 'Escreva do que lembrar.');
      if (!(at > Date.now())) return toast('Lembrete', 'Escolha um horário no futuro.');
      data.reminders.push({ id: uid(), at, text: what.value.trim().slice(0, 200), done: false }); await save({ reminders: data.reminders }); what.value = ''; paintRem();
    } })), remList));
    paintRem();

    // ---- timer e pomodoro ----
    const left = h('b', { class: 'num big' }, '—');
    const tlabel = h('div', { class: 'muted' }, '');
    const mins = h('input', { class: 'field', type: 'number', min: 1, max: 600, value: 10, style: { width: '76px', flex: 'none' }, 'aria-label': 'Minutos' });
    const tick = () => { const t = data.timer; if (t?.endsAt) { left.textContent = hms((t.endsAt - Date.now()) / 1000); tlabel.textContent = t.label || ''; } else { left.textContent = '—'; tlabel.textContent = ''; } };
    const start = async (m, lbl) => { const t = await api.timer(Math.round(m * 60), lbl); data.timer = t; tick(); };
    timers.push(setInterval(tick, 500)); tick();
    grid.append(card('Timer e Pomodoro', 'timer', h('div', { class: 'row' }, left, tlabel),
      h('div', { class: 'row wrap' }, ...[[5, '5 min'], [10, '10 min'], [25, 'Foco 25'], [5.001, 'Pausa 5']].map(([m, l]) => h('button', { class: 'btn sm', onclick: () => start(Math.round(m), /Foco|Pausa/.test(l) ? l : '') }, l)),
        h('span', { class: 'row', style: { gap: '6px', flex: 'none' } }, mins, h('span', { class: 'muted' }, 'min')), h('button', { class: 'btn pri', onclick: () => start(Math.min(600, Math.max(1, +mins.value || 1)), '') }, 'Iniciar'), h('button', { class: 'btn ghost', onclick: async () => { await api.timerStop(); data.timer = null; tick(); } }, 'Parar'))));

    // ---- cronômetro (fica só nesta tela/aparelho) ----
    const sw = JSON.parse(localStorage.getItem('nyxSW') || '{"start":0,"acc":0,"laps":[]}');
    const swSave = () => localStorage.setItem('nyxSW', JSON.stringify(sw));
    const swNow = () => sw.acc + (sw.start ? Date.now() - sw.start : 0);
    const swTxt = h('b', { class: 'num big' }, '0:00'), laps = h('div', { class: 'muted laps' });
    const swPaint = () => { const ms = swNow(); swTxt.textContent = hms(ms / 1000) + '.' + Math.floor(ms % 1000 / 100); laps.replaceChildren(...sw.laps.slice(-6).map((l, i, a) => h('div', {}, `Volta ${sw.laps.length - a.length + i + 1}: ${hms(l / 1000)}`))); };
    const swBtn = h('button', { class: 'btn pri' }, sw.start ? 'Pausar' : 'Começar');
    swBtn.onclick = () => { if (sw.start) { sw.acc += Date.now() - sw.start; sw.start = 0; } else sw.start = Date.now(); swBtn.textContent = NyxI18n.tr(sw.start ? 'Pausar' : 'Começar', SET?.lang || 'pt'); swSave(); };
    timers.push(setInterval(swPaint, 100)); swPaint();
    grid.append(card('Cronômetro', 'timer', swTxt, h('div', { class: 'row' }, swBtn, h('button', { class: 'btn', onclick: () => { if (sw.start) { sw.laps.push(swNow()); swSave(); } } }, 'Volta'),
      h('button', { class: 'btn ghost', onclick: () => { Object.assign(sw, { start: 0, acc: 0, laps: [] }); swSave(); swBtn.textContent = NyxI18n.tr('Começar', SET?.lang || 'pt'); } }, 'Zerar')), laps));

    // ---- notas rápidas (salvam sozinhas) ----
    const notes = h('textarea', { class: 'field notes', placeholder: 'Escreva aqui… (salva sozinho)', maxlength: 20000, 'aria-label': 'Notas rápidas' });
    notes.value = data.notes || ''; let nt = null;
    notes.oninput = () => { clearTimeout(nt); nt = setTimeout(() => save({ notes: notes.value }), 600); };
    grid.append(card('Notas rápidas', 'file', notes));

    // ---- tarefas ----
    const todoList = h('div', { class: 'list' }), todoIn = h('input', { class: 'field', placeholder: 'Nova tarefa…', maxlength: 200 });
    const paintTodo = () => todoList.replaceChildren(...data.todos.map(t => { const ck = h('button', { class: 'check', role: 'checkbox', 'aria-checked': String(t.done), 'aria-label': t.text, html: icon('check', 13) });
      ck.onclick = async () => { t.done = !t.done; ck.setAttribute('aria-checked', String(t.done)); row.classList.toggle('done', t.done); await save({ todos: data.todos }); };
      const row = h('div', { class: 'item' + (t.done ? ' done' : '') }, ck, h('div', { class: 't', style: { minWidth: 0, overflowWrap: 'anywhere' } }, t.text),
        h('button', { class: 'btn sm ghost', title: 'Apagar', 'aria-label': 'Apagar tarefa', html: icon('x', 14), onclick: async () => { data.todos = data.todos.filter(x => x !== t); await save({ todos: data.todos }); paintTodo(); } }));
      return row; }));
    const addTodo = async () => { if (!todoIn.value.trim()) return; data.todos.push({ id: uid(), text: todoIn.value.trim().slice(0, 200), done: false }); todoIn.value = ''; await save({ todos: data.todos }); paintTodo(); };
    todoIn.onkeydown = e => { if (e.key === 'Enter') addTodo(); };
    paintTodo();
    grid.append(card('Tarefas', 'check', h('div', { class: 'row' }, todoIn, h('button', { class: 'btn pri', html: icon('plus', 15), 'aria-label': 'Adicionar tarefa', onclick: addTodo })), todoList,
      h('button', { class: 'btn sm ghost', onclick: async () => { data.todos = data.todos.filter(t => !t.done); await save({ todos: data.todos }); paintTodo(); } }, 'Limpar as feitas')));

    // ---- gerador de senhas ----
    const out = h('input', { class: 'field mono', readonly: true, 'aria-label': 'Senha gerada' }), len = h('input', { type: 'range', min: 8, max: 40, value: 18, 'aria-label': 'Tamanho' });
    const lenTxt = h('span', { class: 'num' }, '18'); let sym = true;
    const gen = () => { const A = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789' + (sym ? '!@#$%&*?-_+=' : ''); const r = new Uint32Array(+len.value); crypto.getRandomValues(r); out.value = [...r].map(x => A[x % A.length]).join(''); lenTxt.textContent = len.value; };
    len.oninput = gen; gen();
    const symB = h('button', { class: 'switch', role: 'switch', 'aria-checked': 'true', 'aria-label': 'Símbolos', onclick: e => { sym = !sym; e.currentTarget.setAttribute('aria-checked', String(sym)); gen(); } });
    grid.append(card('Gerador de senhas', 'lock', out, h('div', { class: 'row wrap' }, h('span', { class: 'muted' }, 'Tamanho'), len, lenTxt, h('span', { class: 'muted' }, 'Símbolos'), symB),
      h('div', { class: 'row' }, h('button', { class: 'btn', html: icon('refresh', 14) + 'Gerar outra', onclick: gen }), h('button', { class: 'btn pri', onclick: async () => { try { await navigator.clipboard.writeText(out.value); toast('Copiada', 'Cole onde precisar.'); } catch { out.select(); } } }, 'Copiar'))));

    // ---- só no PC: histórico da área de transferência e pausas saudáveis ----
    if (api.pc) {
      const swc = (key, after) => { const b = h('button', { class: 'switch', role: 'switch', 'aria-checked': String(!!api.pc.get(key)), 'aria-label': key }); b.onclick = async () => { const on = b.getAttribute('aria-checked') !== 'true'; await api.pc.set(key, on); b.setAttribute('aria-checked', String(on)); after?.(on); }; return b; };
      const clipList = h('div', { class: 'list clips' });
      const paintClips = () => clipList.replaceChildren(...((data.clips || []).length ? data.clips.map((c, i) => h('div', { class: 'item' },
        h('span', { html: icon('clip', 15) }), h('div', { class: 't ell2', title: c.text.slice(0, 400), translate: 'no' }, c.text),
        h('button', { class: 'btn sm', onclick: async () => { await api.pc.clipCopy(i); toast('Copiada', 'Cole onde precisar.'); } }, 'Copiar')))
        : [h('div', { class: 'muted' }, api.pc.get('extras.clipboard') ? 'Copie um texto e ele aparece aqui.' : 'Desligado.')]));
      paintClips();
      grid.append(card('Área de transferência', 'clip',
        h('div', { class: 'row' }, h('span', { class: 'muted', style: { flex: 1, fontSize: '12.5px' } }, 'Guarda os últimos 30 textos copiados, cifrados. Senhas e chaves são ignoradas.'), swc('extras.clipboard', paintClips)),
        clipList, h('button', { class: 'btn sm ghost', onclick: async () => { await api.pc.clipClear(); data.clips = []; paintClips(); } }, 'Limpar histórico')));
      const every = h('div', { class: 'seg' }, ...[30, 45, 60, 90].map(n => { const b = h('button', { class: api.pc.get('extras.breakMin') === n ? 'on' : '' }, n + ' min'); b.onclick = async () => { await api.pc.set('extras.breakMin', n); every.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }; return b; }));
      grid.append(card('Pausas saudáveis', 'bolt',
        h('div', { class: 'row' }, h('span', { class: 'muted', style: { flex: 1, fontSize: '12.5px' } }, 'Depois de um tempo usando o PC sem parar, o Nyx e o mascote lembram você de levantar, alongar e beber água.'), swc('extras.breaks')),
        h('div', { class: 'row wrap' }, h('span', { class: 'muted' }, 'Lembrar a cada'), every)));
      grid.append(card('Comandos rápidos', 'spark', h('p', { class: 'muted', style: { margin: 0, fontSize: '12.5px', lineHeight: 1.5 } }, 'Escreva na ilha, no chat ou para o mascote e o Nyx faz na hora, sem esperar a IA:'),
        h('div', { class: 'list cmds', translate: 'no' }, ...['timer 10 min', 'alarme 7:30', 'me lembre em 20 min de beber água', 'lembrete 15h reunião', 'nota comprar pão', 'tarefa pagar a conta', '= 15*3+2', '15% de 80', '10 km em milhas', '30 c para f'].map(c => h('code', {}, c)))));
    }
    root.replaceChildren(grid);
  }
  return { render, hms };
})();
