(() => {
  const D = JSON.parse(document.getElementById("rates").textContent);
  const NB = "\u00a0";
  const MON = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
  const cents = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
  const group3 = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, NB);
  const money = (x) => {
    const [a, b] = cents(x).toFixed(2).split(".");
    return group3(a) + (b === "00" ? "" : "," + b) + NB + "грн";
  };
  const digits = (s) => Math.min(Number(s.replace(/\D/g, "").slice(0, 10)), 1e9) || 0;
  const kyivToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv" }).format(new Date());
  const human = (iso) => { const [, m, d] = iso.split("-").map(Number); return `${d} ${MON[m - 1]}`; };
  const daysTo = (iso) => Math.round((Date.parse(iso) - Date.parse(kyivToday())) / 864e5);
  const inDays = (n) => {
    if (n === 0) return "сьогодні";
    if (n === 1) return "завтра";
    const a = n % 10, b = n % 100;
    return `через ${n} ${a === 1 && b !== 11 ? "день" : a > 1 && a < 5 && (b < 12 || b > 14) ? "дні" : "днів"}`;
  };
  // Форматує число з пробілами й лишає курсор біля тієї ж цифри
  const numeric = (el, fn) => el.addEventListener("input", () => {
    const after = el.value.slice(el.selectionStart).replace(/\D/g, "").length;
    const v = digits(el.value);
    el.value = el.value.replace(/\D/g, "") ? group3(String(v)) : "";
    let pos = el.value.length;
    for (let left = after; left > 0 && pos > 0;) if (/\d/.test(el.value[--pos])) left--;
    el.setSelectionRange(pos, pos);
    fn(v);
  });

  const till = document.querySelector("[data-till]");
  if (till) {
    const $ = (s) => till.querySelector(s);
    const paper = $(".paper"), inc = $("#inc"), range = $("#inc-range"), vat = $("#vat");
    const render = (reprint) => {
      const g = $("[name=grp]:checked").value;
      $(".till-g3").hidden = g !== "3";
      let rows, total, year, label, note;
      if (g === "3") {
        const q = digits(inc.value), rate = vat.checked ? 0.03 : 0.05;
        rows = [[`Єдиний податок ${rate * 100}%`, cents(q * rate)], ["Військовий збір 1%", cents(q * 0.01)], ["ЄСВ за себе", cents(D.esv * 3)]];
        total = rows.reduce((s, r) => s + r[1], 0);
        year = total * 4;
        label = "Разом за квартал";
        note = q * 4 > D.limits["3"]
          ? `За такого доходу ти перевищиш річний ліміт 3 групи, ${money(D.limits["3"])}. Із суми понад ліміт податок 15%, тут це не враховано.`
          : "Рахуємо мінімальний ЄСВ. Сума за рік — якщо дохід щокварталу однаковий.";
      } else {
        rows = [["Єдиний податок", D.ep[g]], ["Військовий збір", D.vz], ["ЄСВ за себе", D.esv]];
        total = rows.reduce((s, r) => s + r[1], 0);
        year = total * 12;
        label = "Разом на місяць";
        note = "Єдиний податок узято за максимальною ставкою. Точну встановлює місцева рада.";
      }
      $(".lines").replaceChildren(...rows.map(([n, v]) => {
        const row = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd");
        dt.textContent = n; dd.textContent = money(v); row.append(dt, dd);
        return row;
      }));
      $("[data-total-label]").textContent = label;
      $("[data-total]").textContent = money(total);
      $("[data-year]").textContent = `${money(year)} за рік`;
      $("[data-note]").textContent = note;
      const today = kyivToday(), next = D.deadlines.find((d) => d.g.includes(g) && d.pay >= today), el = $("[data-next]");
      el.hidden = !next;
      if (next) el.textContent = `Найближчий строк: ${human(next.pay)}, ${inDays(daysTo(next.pay))}. ${next.t}.`;
      if (reprint) { paper.classList.remove("print"); void paper.offsetWidth; paper.classList.add("print"); }
    };
    till.querySelectorAll("[name=grp]").forEach((r) => r.addEventListener("change", () => render(true)));
    vat.addEventListener("change", () => render(false));
    range.addEventListener("input", () => { inc.value = group3(range.value); render(false); });
    numeric(inc, (v) => { range.value = v; render(false); });
    render(true);
  }

  // Каси зарплати, депозиту, крипти, судового збору і строків. Формули — ті самі, що в calculators.py
  const dec = (s) => Math.min(parseFloat(s.replace(",", ".").replace(/[^\d.]/g, "")) || 0, 100);
  const taxes = (x) => [["Податок на доходи 18%", -cents(x * 0.18)], ["Військовий збір 5%", -cents(x * 0.05)]];
  const sum = (rows) => cents(rows.reduce((s, r) => s + r[1], 0));
  const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a > 1 && a < 5 && (b < 12 || b > 14) ? few : many; };
  const CALC = {
    // Усі варіанти пораховано під час збірки, у calculators.py: тут лише вибір
    newfop($) {
      const table = JSON.parse($("[data-newfop]").textContent);
      return table[$("#nf-m").value][$("[name=nf]:checked").value];
    },
    salary($) {
      const net = $("[name=sal]:checked").value === "net", v = digits($("#sal-sum").value), gross = net ? cents(v / 0.77) : v;
      const rows = [["Нараховано", gross], ...taxes(gross)];
      return { rows, total: net ? v : sum(rows),
        note: gross < D.mzp ? "Якщо це повна ставка, сума нижча за мінімальну зарплату 2027 року."
          : gross > D.mzp * 20 ? "" : `Роботодавець окремо платить 22% соціального внеску: ${money(gross * 0.22)}.` };
    },
    deposit($) {
      const rate = dec($("#dep-rate").value), interest = cents(digits($("#dep-sum").value) * rate / 100 * Math.min(digits($("#dep-m").value), 600) / 12);
      const rows = [["Відсотки від банку", interest], ...taxes(interest)];
      return { rows, total: sum(rows), note: `Чиста ставка: ${(rate * 0.77).toFixed(2).replace(".", ",")}% річних. Без додавання відсотків до вкладу.` };
    },
    crypto($) {
      const old = $("[name=cr-when]:checked").value === "old", sell = digits($("#cr-sell").value), buy = $("#cr-buy");
      buy.parentElement.hidden = old;
      if (old) {
        const a = cents(sell * 0.1), b = sell <= D.mzp ? 0 : cents(sell * 0.23);
        return { rows: [["З пільгою, 10%", a], ["Без пільги, 23%", b]], total: Math.min(a, b), label: "Менший податок",
          note: b === 0 ? `Якщо за весь рік вийшло не більше за ${money(D.mzp)}, податку немає.`
            : "Для продажу в липні–грудні 2027 року. Обидві ставки — з усієї суми продажу, ціну купівлі не віднімають. Закон ще можуть змінити." };
      }
      const profit = Math.max(sell - digits(buy.value), 0), t = profit <= D.mzp ? 0 : profit, a = cents(t * 0.18), b = cents(t * 0.05);
      return { rows: [["Прибуток", profit], ["Податок на доходи 18%", a], ["Військовий збір 5%", b]], total: cents(a + b), label: "Податок",
        note: !profit ? "Прибутку немає, тому податку теж немає."
          : t === 0 ? `Якщо прибуток за весь рік не більший за ${money(D.mzp)}, податку немає.`
          : "Якщо витрати на купівлю підтверджено документами. Закон ще можуть змінити." };
    },
    court($) {
      const x = D.court.find((c) => c.k === $("#ct-doc").value), inp = $("#ct-sum");
      inp.parentElement.hidden = !x.p;
      const price = digits(inp.value), raw = x.p ? Math.min(Math.max(price * x.p / 100, x.lo), x.hi || Infinity) : x.lo;
      const paper = cents(raw), e = $("#ct-e").checked, rows = [["Ставка на папері", paper]];
      if (e) rows.push(["Знижка 20%", cents(cents(paper * 0.8) - paper)]);
      const pct = x.p && `${String(x.p).replace(".", ",")}% ціни позову`;
      return { rows, total: sum(rows), note: (!x.p ? "" : raw === x.lo ? `Це мінімум: ${pct} було б менше. ` : raw === x.hi ? `Це максимум: ${pct} було б більше. ` : `Це ${pct}. `) + "Для фізичної особи в цивільній справі." };
    },
    term($) {
      const t = D.terms[$("#tm-act").value], v = $("#tm-day").value;
      $("[data-since]").textContent = t.s.startsWith("дня,") ? t.s.replace("дня", "День") : `Дата ${t.s}`;
      const unit = t.u === "d" ? plural(t.n, "день", "дні", "днів") : plural(t.n, "місяць", "місяці", "місяців");
      const rows = [["Строк", `${t.n}${NB}${unit}`], ["Норма", t.a]];
      if (!v) return { rows, total: "—", note: "Вкажи дату, і ми порахуємо останній день." };
      const [y, m, d] = v.split("-").map(Number);
      let end = t.u === "d" ? new Date(Date.UTC(y, m - 1, d + t.n))
        : new Date(Date.UTC(y, m - 1 + t.n, Math.min(d, new Date(Date.UTC(y, m + t.n, 0)).getUTCDate())));
      const off = [1, 0, 0, 0, 0, 0, 2][end.getUTCDay()];
      end = new Date(end.getTime() + off * 864e5);
      return { rows, total: `${end.getUTCDate()} ${MON[end.getUTCMonth()]} ${end.getUTCFullYear()}`,
        note: off ? "Строк закінчувався у вихідний, тому його перенесено на понеділок." : "Якщо останній день — вихідний, строк переходить на перший робочий день." };
    },
  };
  const print = (box) => { const p = box.querySelector(".paper"); p.classList.remove("print"); void p.offsetWidth; p.classList.add("print"); };
  document.querySelectorAll("[data-calc]").forEach((box) => {
    const $ = (s) => box.querySelector(s), show = (x) => (typeof x === "number" ? money(x).replace("-", "−") : x);
    const render = () => {
      const r = CALC[box.dataset.calc]($);
      $(".lines").replaceChildren(...r.rows.map(([n, v, sub]) => {
        const row = document.createElement("div"), dt = document.createElement("dt"), dd = document.createElement("dd");
        dt.textContent = n; dd.textContent = show(v); row.append(dt, dd);
        if (sub) { const s = document.createElement("small"); s.textContent = sub; dt.append(s); }
        return row;
      }));
      $("[data-total]").textContent = show(r.total);
      $("[data-note]").textContent = r.note;
      if (r.label) $("[data-label]").textContent = r.label;
    };
    const day = $("[type=date]");
    if (day) day.value = kyivToday();
    const month = $("#nf-m"), now = kyivToday().slice(0, 7);
    if (month && [...month.options].some((o) => o.value === now)) month.value = now;
    box.querySelectorAll("[inputmode=numeric]").forEach((i) => numeric(i, render));
    box.querySelectorAll("[inputmode=decimal]").forEach((i) => i.addEventListener("input", render));
    box.querySelectorAll("select,[type=radio],[type=checkbox],[type=date]").forEach((i) => i.addEventListener("change", render));
    render();
  });

  const tabs = [...document.querySelectorAll("[data-tab]")];
  const pick = (a) => {
    tabs.forEach((t) => (t === a ? t.setAttribute("aria-current", "true") : t.removeAttribute("aria-current")));
    document.querySelectorAll("[data-panel]").forEach((p) => { p.hidden = p.dataset.panel !== a.dataset.tab; if (!p.hidden) print(p); });
  };
  tabs.forEach((a) => a.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); pick(a);
    if (matchMedia("(max-width:60rem)").matches) document.querySelector(".panels").scrollIntoView({ block: "start" });
  }));
  if (tabs[0]) tabs[0].setAttribute("aria-current", "true");

  const lim = document.querySelector("[data-limits]");
  if (lim) {
    lim.querySelectorAll("[hidden]").forEach((el) => { el.hidden = false; });
    const inp = lim.querySelector("#year-inc"), out = lim.querySelector("[data-verdict]"), max = D.limits["3"];
    const show = (v) => {
      lim.querySelectorAll(".bar").forEach((b) => {
        const over = v > D.limits[b.dataset.g];
        b.classList.toggle("over", over);
        b.querySelector(".track").style.setProperty("--v", `${Math.min(v / max, 1) * 100}%`);
      });
      const fit = ["1", "2", "3"].filter((g) => v <= D.limits[g]);
      out.textContent = !fit.length ? `Це більше за ліміт 3 групи на ${money(v - max)}. На цю суму нарахують 15%, а далі — загальна система.`
        : fit.length === 3 ? "За доходом підходить будь-яка група."
        : fit.length === 2 ? "За доходом підходить 2 або 3 група." : "За доходом підходить тільки 3 група.";
    };
    numeric(inp, show);
    show(digits(inp.value));
  }

  const cal = document.querySelector("[data-cal]");
  if (cal) {
    cal.querySelector(".seg").hidden = false;
    const today = kyivToday(), items = [...cal.querySelectorAll("li")];
    const apply = () => {
      const g = cal.querySelector("[name=cal]:checked").value;
      items.forEach((li) => { li.hidden = !!g && !li.dataset.g.includes(g); li.classList.toggle("past", li.dataset.d < today); li.classList.remove("soon"); });
      items.find((li) => !li.hidden && li.dataset.d >= today)?.classList.add("soon");
      cal.querySelectorAll(".month").forEach((m) => { m.hidden = !m.querySelector("li:not([hidden])"); });
      cal.querySelectorAll("[data-ics]").forEach((a) => { a.hidden = !!g && !a.dataset.ics.includes(g); });
    };
    cal.querySelectorAll("[name=cal]").forEach((r) => r.addEventListener("change", apply));
    apply();
  }
})();
