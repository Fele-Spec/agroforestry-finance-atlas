(function () {
  "use strict";

  const A = window.ATLAS;
  if (!A) return;

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const fmt = (n, d = 0) => Number(n).toLocaleString("zh-CN", { minimumFractionDigits: d, maximumFractionDigits: d });

  function erf(x) {
    const sign = x < 0 ? -1 : 1;
    x = Math.abs(x);
    const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
    const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
    const t = 1 / (1 + p * x);
    const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
    return sign * y;
  }
  const cdf = (x) => 0.5 * (1 + erf(x / Math.SQRT2));
  function black76(f, k, t, r, sigma, kind) {
    const d1 = (Math.log(f / k) + 0.5 * sigma * sigma * t) / (sigma * Math.sqrt(t));
    const d2 = d1 - sigma * Math.sqrt(t);
    if (kind === "call") return Math.exp(-r * t) * (f * cdf(d1) - k * cdf(d2));
    return Math.exp(-r * t) * (k * cdf(-d2) - f * cdf(-d1));
  }

  function svgEl(name, attrs = {}) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", name);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
    return el;
  }

  function renderLine(container, labels, series, opts = {}) {
    if (!container) return;
    const W = 720, H = 260;
    const m = { l: 51, r: 15, t: opts.legend ? 39 : 20, b: 31 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const all = series.flatMap(s => s.values);
    let min = Math.min(...all), max = Math.max(...all);
    const pad = (max - min) * 0.12 || 1;
    min -= pad; max += pad;
    const x = i => m.l + (labels.length === 1 ? iw / 2 : (i * iw) / (labels.length - 1));
    const y = v => m.t + ih - ((v - min) / (max - min)) * ih;
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", "aria-hidden": "true" });
    for (let i = 0; i <= 4; i++) {
      const yy = m.t + (ih * i) / 4;
      svg.appendChild(svgEl("line", { x1: m.l, x2: W - m.r, y1: yy, y2: yy, stroke: "rgba(231,242,224,.11)", "stroke-width": 1 }));
      const tv = max - ((max - min) * i) / 4;
      const t = svgEl("text", { x: m.l - 8, y: yy + 3, "text-anchor": "end" });
      t.textContent = opts.decimals ? tv.toFixed(opts.decimals) : Math.round(tv).toLocaleString("zh-CN");
      svg.appendChild(t);
    }
    labels.forEach((lab, i) => {
      if (i % (opts.every || 1) !== 0 && i !== labels.length - 1) return;
      const t = svgEl("text", { x: x(i), y: H - 9, "text-anchor": "middle" });
      t.textContent = lab;
      svg.appendChild(t);
    });
    if (series.length > 1) {
      let lx = m.l;
      series.forEach(s => {
        svg.appendChild(svgEl("line", { x1: lx, x2: lx + 18, y1: 17, y2: 17, stroke: s.color, "stroke-width": 2 }));
        const t = svgEl("text", { x: lx + 24, y: 21, class: "chart-label" });
        t.textContent = s.name;
        svg.appendChild(t);
        lx += 30 + s.name.length * 12;
      });
    }
    series.forEach(s => {
      const d = s.values.map((v, i) => `${i ? "L" : "M"} ${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join(" ");
      svg.appendChild(svgEl("path", { d, fill: "none", stroke: s.color, "stroke-width": s.width || 2.2, "stroke-linecap": "round", "stroke-linejoin": "round" }));
      s.values.forEach((v, i) => {
        svg.appendChild(svgEl("circle", { cx: x(i), cy: y(v), r: 2.7, fill: s.color }));
      });
    });
    if (opts.labelLast) {
      const s = series[0];
      const lx = x(labels.length - 1), ly = y(s.values[s.values.length - 1]);
      const t = svgEl("text", { x: lx - 4, y: ly - 10, "text-anchor": "end", class: "chart-value" });
      t.textContent = opts.decimals ? s.values[s.values.length - 1].toFixed(opts.decimals) : fmt(s.values[s.values.length - 1]);
      svg.appendChild(t);
    }
    container.innerHTML = "";
    container.appendChild(svg);
  }

  function renderBar(container, labels, values, opts = {}) {
    if (!container) return;
    const W = 720, H = 260, m = { l: 52, r: 16, t: 26, b: 31 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const max = opts.max || Math.ceil(Math.max(...values) / 500) * 500;
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", "aria-hidden": "true" });
    for (let i = 0; i <= 4; i++) {
      const yy = m.t + (ih * i) / 4;
      svg.appendChild(svgEl("line", { x1: m.l, x2: W - m.r, y1: yy, y2: yy, stroke: "rgba(231,242,224,.11)", "stroke-width": 1 }));
      const t = svgEl("text", { x: m.l - 8, y: yy + 3, "text-anchor": "end" });
      t.textContent = Math.round(max - (max * i) / 4).toLocaleString("zh-CN");
      svg.appendChild(t);
    }
    const bw = Math.min(70, iw / labels.length * 0.58);
    values.forEach((v, i) => {
      const cx = m.l + (iw / labels.length) * (i + 0.5);
      const h = (v / max) * ih;
      const r = svgEl("rect", { x: cx - bw / 2, y: m.t + ih - h, width: bw, height: h, fill: i === values.length - 1 ? opts.accent || "#cc7c51" : "rgba(139,162,134,.52)" });
      svg.appendChild(r);
      const t = svgEl("text", { x: cx, y: m.t + ih - h - 8, "text-anchor": "middle", class: "chart-value" });
      t.textContent = fmt(v, 1);
      svg.appendChild(t);
      const lab = svgEl("text", { x: cx, y: H - 9, "text-anchor": "middle" });
      lab.textContent = labels[i];
      svg.appendChild(lab);
    });
    container.innerHTML = "";
    container.appendChild(svg);
  }

  function tableFor(container, labels, series) {
    if (!container) return;
    const table = document.createElement("table");
    const thead = document.createElement("thead");
    const tr = document.createElement("tr");
    ["期间", ...series.map(s => s.name)].forEach(h => {
      const th = document.createElement("th"); th.textContent = h; tr.appendChild(th);
    });
    thead.appendChild(tr); table.appendChild(thead);
    const tbody = document.createElement("tbody");
    labels.forEach((lab, i) => {
      const row = document.createElement("tr");
      [lab, ...series.map(s => fmt(s.values[i], 2))].forEach(v => {
        const td = document.createElement("td"); td.textContent = v; row.appendChild(td);
      });
      tbody.appendChild(row);
    });
    table.appendChild(tbody);
    container.innerHTML = "";
    container.appendChild(table);
  }

  function initCharts() {
    const monthly = A.monthly || [];
    const wood = monthly.filter(x => x.product === "原木").sort((a, b) => a.month.localeCompare(b.month));
    const woodLabels = wood.map(x => `${Number(x.month.slice(5))}月`);
    const woodValues = wood.map(x => Number(x.implied_avg_price_cny_per_unit));
    renderLine($("#chart-wood"), woodLabels, [{ name: "原木月均隐含价", values: woodValues, color: "#d4a64b" }], { decimals: 0, labelLast: true });
    tableFor($("#table-wood"), woodLabels, [{ name: "元/m³", values: woodValues }]);

    const dis = (A.annual || []).filter(x => x.series === "全国自然灾害直接经济损失").sort((a, b) => a.year - b.year);
    renderBar($("#chart-disaster"), dis.map(x => x.year), dis.map(x => Number(x.value)), { max: 4500 });
    tableFor($("#table-disaster"), dis.map(x => x.year), [{ name: "亿元", values: dis.map(x => Number(x.value)) }]);

    const corn = monthly.filter(x => x.product === "玉米").sort((a, b) => a.month.localeCompare(b.month));
    const meal = monthly.filter(x => x.product === "豆粕").sort((a, b) => a.month.localeCompare(b.month));
    const c0 = Number(corn[0].implied_avg_price_cny_per_unit), m0 = Number(meal[0].implied_avg_price_cny_per_unit);
    const futuresLabels = corn.map(x => `${Number(x.month.slice(5))}月`);
    const cIdx = corn.map(x => Number(x.implied_avg_price_cny_per_unit) / c0 * 100);
    const mIdx = meal.map(x => Number(x.implied_avg_price_cny_per_unit) / m0 * 100);
    renderLine($("#chart-futures"), futuresLabels, [
      { name: "玉米", values: cIdx, color: "#d4a64b" },
      { name: "豆粕", values: mIdx, color: "#cc7c51" }
    ], { decimals: 1, legend: true });
    tableFor($("#table-futures"), futuresLabels, [{ name: "玉米", values: cIdx }, { name: "豆粕", values: mIdx }]);
  }

  function initTabs() {
    const buttons = $$(".tool-tab");
    const panels = $$(".tool-panel");
    function set(tool) {
      buttons.forEach(b => {
        const on = b.dataset.tool === tool;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      panels.forEach(p => { p.hidden = !(tool === "all" || p.dataset.panel === tool); });
    }
    buttons.forEach(b => b.addEventListener("click", () => set(b.dataset.tool)));
  }

  function initTable() {
    const state = { filter: "all", query: "" };
    const tbody = $("#dataTable tbody");
    const count = $("#tableCount");
    function render() {
      const q = state.query.trim().toLowerCase();
      const rows = A.indicators.filter(x => {
        if (state.filter !== "all" && x.tool !== state.filter) return false;
        if (!q) return true;
        return [x.indicator, x.category, x.unit, x.period, x.source_org, x.source_title, x.value, x.note]
          .join(" ").toLowerCase().includes(q);
      });
      tbody.innerHTML = "";
      rows.forEach(x => {
        const tr = document.createElement("tr");
        const cells = [
          ["c-tool", x.tool],
          ["c-ind", x.indicator],
          ["c-val", x.value],
          ["c-unit", x.unit],
          ["c-period", x.period],
          ["", x.category]
        ];
        cells.forEach(([cls, text]) => {
          const td = document.createElement("td");
          if (cls) td.className = cls;
          td.textContent = text;
          tr.appendChild(td);
        });
        const td = document.createElement("td");
        td.className = "c-src";
        const a = document.createElement("a");
        a.href = x.source_url; a.target = "_blank"; a.rel = "noopener";
        const badge = document.createElement("span");
        badge.className = `badge badge-${x.evidence_level.toLowerCase()}`;
        badge.textContent = x.evidence_level;
        const label = document.createElement("span");
        label.textContent = x.source_id;
        a.appendChild(badge); a.appendChild(label);
        a.title = `${x.source_org} · ${x.source_title}`;
        td.appendChild(a);
        tr.appendChild(td);
        tbody.appendChild(tr);
      });
      count.textContent = `显示 ${rows.length} 条 / 共 ${A.indicators.length} 条`;
    }
    $$(".filter-chips .chip").forEach(b => {
      b.addEventListener("click", () => {
        $$(".filter-chips .chip").forEach(x => x.classList.remove("is-active"));
        b.classList.add("is-active");
        state.filter = b.dataset.filter;
        render();
      });
    });
    $("#dataSearch").addEventListener("input", e => {
      state.query = e.target.value;
      render();
    });
    render();
  }

  function initSources() {
    const root = $("#sourceList");
    if (!root) return;
    root.innerHTML = "";
    A.sources.forEach(s => {
      const item = document.createElement("div");
      item.className = "source-item";
      const id = document.createElement("div");
      id.className = "source-id";
      id.textContent = s.id;
      const body = document.createElement("div");
      const h = document.createElement("h4");
      const a = document.createElement("a");
      a.href = s.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = s.title;
      h.appendChild(a);
      const p = document.createElement("p");
      p.textContent = `${s.org} · ${s.date} · ${s.type}`;
      body.appendChild(h); body.appendChild(p);
      const badge = document.createElement("span");
      badge.className = `badge badge-${s.level.toLowerCase()}`;
      badge.textContent = s.level;
      item.appendChild(id); item.appendChild(body); item.appendChild(badge);
      root.appendChild(item);
    });
  }

  function initCalcs() {
    const spot = A.derived.dce_annual["原木"].price;
    const r = 0.016967;
    const carry = $("#carry"), sigma = $("#sigma");
    function updateForward() {
      const c = Number(carry.value) / 100, s = Number(sigma.value) / 100;
      const f = spot * (1 + c);
      const prem = black76(f, f, 1, r, s);
      $("#carryOut").textContent = `${Number(carry.value).toFixed(1)}%`;
      $("#sigmaOut").textContent = `${sigma.value}%`;
      $("#forwardOut").textContent = f.toFixed(2);
      $("#premiumOut").textContent = prem.toFixed(2);
      $("#premiumTotal").textContent = `${(prem * 10000 / 10000).toFixed(2)} 万元`;
    }
    carry.addEventListener("input", updateForward);
    sigma.addEventListener("input", updateForward);
    updateForward();

    const perHa = A.derived.carbon_project_revenue_per_ha;
    const bond = $("#bondSize"), coupon = $("#coupon"), area = $("#area");
    function updateCarbon() {
      const b = Number(bond.value) * 1e8, c = Number(coupon.value) / 100, ha = Number(area.value);
      const interest = b * c, carbon = ha * perHa, coverage = carbon / interest;
      $("#bondSizeOut").textContent = `${Number(bond.value).toFixed(1)} 亿元`;
      $("#couponOut").textContent = `${Number(coupon.value).toFixed(1)}%`;
      $("#areaOut").textContent = `${fmt(ha, 0)} 公顷`;
      $("#coverageOut").textContent = `${(coverage * 100).toFixed(1)}%`;
      $("#interestOut").textContent = `${fmt(interest / 10000, 1)} 万元`;
      const warn = $("#coverageWarn");
      warn.classList.toggle("is-warn", coverage < 1);
      warn.querySelector("span").textContent = `年利息；碳收入约 ${fmt(carbon / 10000, 2)} 万元`;
    }
    bond.addEventListener("input", updateCarbon);
    coupon.addEventListener("input", updateCarbon);
    area.addEventListener("input", updateCarbon);
    updateCarbon();

    const price = A.derived.dce_annual["玉米"].price;
    const qty = 10000, loan = price * qty * 0.70;
    const move = $("#priceMove");
    function updateLtv() {
      const chg = Number(move.value) / 100, p = price * (1 + chg);
      const value = p * qty, hedge = (price - p) * qty, net = value + hedge;
      const ltvUn = loan / value, ltvHed = loan / net;
      $("#priceMoveOut").textContent = `${Number(move.value) > 0 ? "+" : ""}${move.value}%`;
      $("#priceOut").textContent = `${fmt(p, 2)} 元/吨`;
      $("#collateralOut").textContent = `${fmt(value / 10000, 0)} 万元`;
      $("#hedgePnl").textContent = `${fmt(hedge / 10000, 1)} 万元`;
      $("#ltvUnhedged").textContent = `${(ltvUn * 100).toFixed(1)}%`;
      $("#ltvHedged").textContent = `${(ltvHed * 100).toFixed(1)}%`;
      const fill = $("#ltvMeterFill");
      fill.style.width = `${Math.min(100, ltvUn * 100)}%`;
      fill.style.background = ltvUn > 1 ? "#f0b27a" : ltvUn > 0.8 ? "#d4a64b" : "#8ba286";
      $("#ltvUnhedged").closest(".calc-result").children[0].classList.toggle("is-warn", ltvUn > 1);
    }
    move.addEventListener("input", updateLtv);
    updateLtv();
  }

  function initProgress() {
    const bar = $("#progress");
    const update = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = `${h > 0 ? Math.min(100, (window.scrollY / h) * 100) : 0}%`;
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  initCharts();
  initTabs();
  initTable();
  initSources();
  initCalcs();
  initProgress();
})();
