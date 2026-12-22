const $ = id => document.getElementById(id);
const review = new URLSearchParams(location.search).get("mode") === "review";
const previewText = {
  ru: ["Режим предпросмотра — заявка пойдёт на проверку","Скопировать текст","Скопируйте карточку для проверки.","Текст скопирован","Выделите и скопируйте текст карточки."],
  he: ["מצב תצוגה מקדימה — הבקשה מיועדת לבדיקה","העתקת הטקסט","העתיקו את פרטי הבקשה לבדיקה.","הטקסט הועתק","אפשר לסמן ולהעתיק את הטקסט."]
};
const copy = {
  ru: {title:"Подбор матраса", step:"Шаг", of:"из", back:"Назад", next:"Далее", review:"Посмотреть карточку", summary:"Ваша карточка подбора", send:"Открыть в WhatsApp", note:"Проверьте ответы. Отправку вы подтвердите в WhatsApp.", comment:"Свой ответ или комментарий", single:"Выберите вариант или напишите свой ответ.", multi:"Можно выбрать несколько вариантов или написать свой ответ.", optional:"Этот вопрос можно пропустить.", empty:"Без ответа", choose:"Выберите вариант или напишите ответ.", method:"Выберите формат связи.", invalid:"Введите номер телефона с кодом страны или города.", visit:"Адрес мастерской"},
  he: {title:"התאמת מזרן", step:"שלב", of:"מתוך", back:"חזרה", next:"המשך", review:"לבדיקת הפרטים", summary:"סיכום הבקשה שלכם", send:"פתיחה בוואטסאפ", note:"כדאי לבדוק את הפרטים. את השליחה מאשרים בוואטסאפ.", comment:"תשובה משלכם או הערה", single:"אפשר לבחור תשובה או לכתוב במילים שלכם.", multi:"אפשר לבחור כמה תשובות או לכתוב במילים שלכם.", optional:"אפשר לדלג על השאלה הזאת.", empty:"ללא תשובה", choose:"בחרו תשובה או כתבו במילים שלכם.", method:"בחרו איך תרצו להמשיך.", invalid:"הזינו מספר טלפון כולל קידומת.", visit:"כתובת הסדנה"}
};
let lang = "ru", page = -1, model;
let copyTimer;
const answers = new Map();
const contact = {};
const t = key => copy[lang][key];
const el = (tag, text) => Object.assign(document.createElement(tag), {textContent:text ?? ""});
function activeSteps() {
  const couple = answers.get("sleepers")?.ids.includes("two");
  const personal = model.steps.filter(s => s.personal);
  return model.steps.flatMap(s => {
    if (!couple || !s.personal) return [s];
    if (s !== personal[0]) return [];
    return [1,2].flatMap(person => personal.map(step => ({
      ...step, id: person === 1 ? step.id : step.id + "_2", person
    })));
  });
}
function caption(step, key) {
  const prefix = lang === "ru" ? "Человек " : "אדם ";
  return (step.person ? prefix + step.person + " · " : "") + step[key][lang];
}
function rows() {
  const result = activeSteps().map(step => {
    const a = answers.get(step.id);
    const values = step.options.filter(o => a.ids.includes(o.id)).map(o => o[lang]);
    if (a.comment.trim()) values.push(a.comment.trim());
    return [caption(step,'label'), values.join(" · ") || t("empty")];
  });
  const last = model.steps.at(-1);
  if (answers.get(last.id).ids.includes("visit_holon")) result.push([t("visit"), model.business.address[lang]]);
  for (const f of last.fields) result.push([f.label[lang], contact[f.id].trim()]);
  return result;
}
function addField(parent, id, title, control) {
  const label = el("label", title);
  label.htmlFor = control.id = id;
  parent.append(label, control);
}
function render(focus = false) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
  for (const code of model.languages) $(code).setAttribute("aria-pressed", String(code === lang));
  const steps = activeSteps(), done = page === steps.length, s = steps[page];
  $("title").textContent = t("title");
  $("address").textContent = model.business.address[lang];
  $("business-phone").textContent = model.business.phone;
  $("badge").hidden = !review;
  $("badge").textContent = previewText[lang][0];
  clearTimeout(copyTimer);
  $("shareCard").hidden = true;
  $("copyCard").hidden = true;
  $("feedback").textContent = "";
  const welcome = $("welcome");
  welcome.hidden = page >= 0;
  $("form").hidden = page < 0;
  $("bar").parentElement.hidden = page < 0;
  welcome.replaceChildren();
  if (page < 0) {
    const start = el("button",lang === "ru" ? "Начать подбор" : "להתחלת ההתאמה");
    start.id = "start";
    start.onclick = () => { page = 0; render(true); };
    welcome.append(el("p", model.business.service[lang]),start);
    const links = el("details");
    links.append(el("summary",lang === "ru" ? "Сначала познакомиться с мастером" : "רוצים להכיר קודם את בעל המלאכה?"));
    for (const item of Array.isArray(model.media) ? model.media : []) {
      if (!item?.title?.[lang] || !/^https:\/\/(?:www\.)?instagram\.com\//i.test(item.url)) continue;
      const link = el("a",item.title[lang]);
      Object.assign(link,{href:item.url,target:"_blank",rel:"noopener noreferrer"});
      links.append(link);
    }
    if (links.children.length > 1) welcome.append(links);
    return;
  }
  $("count").textContent = t("step") + " " + Math.min(page+1,steps.length) + " " + t("of") + " " + steps.length;
  $("bar").max = steps.length;
  $("bar").value = Math.min(page+1,steps.length);
  $("bar").setAttribute("aria-label",$("count").textContent);
  $("question").textContent = done ? t("summary") : caption(s,'question');
  $("back").textContent = t("back"); $("back").hidden = page === 0;
  $("next").hidden = done; $("send").hidden = !done || review;
  $("next").textContent = page === steps.length-1 ? t("review") : t("next");
  if (s?.person === 1 && steps[page+1]?.person === 2) {
    $("next").textContent = lang === "ru" ? "Перейти ко второму человеку" : "להמשך לפרטים של האדם השני";
  }
  $("error").textContent = "";
  const host = $("answers"); host.replaceChildren();
  if (done) {
    $("hint").textContent = t("note");
    const dl = el("dl"), list = rows();
    for (const [key,value] of list) dl.append(el("dt",key),Object.assign(el("dd",value),{dir:"auto"}));
    host.append(dl);
    const text = [model.business.name + " — " + t("title"), ...list.map(([k,v]) => k + ": " + v)].join("\n");
    if (review) {
      const words = previewText[lang];
      $("hint").textContent = "";
      const button = $("copyCard");
      button.hidden = false;
      button.textContent = words[1];
      const copyText = async () => {
        try {
          await navigator.clipboard.writeText(text);
          button.textContent = lang === "ru" ? "✓ Скопировано" : "✓ הועתק";
          clearTimeout(copyTimer);
          copyTimer = setTimeout(() => { button.textContent = words[1]; }, 3000);
          $("feedback").textContent = "";
        } catch {
          let field = $("manualCopy");
          if (!field) { field = el("textarea"); field.id = "manualCopy"; field.readOnly = true; field.setAttribute("aria-label",words[1]); host.append(field); }
          field.value = text; field.focus(); field.select();
          $("feedback").textContent = words[4];
        }
      };
      button.onclick = copyText;
      const share = $("shareCard");
      share.hidden = false;
      share.textContent = lang === "ru" ? "Поделиться" : "שיתוף";
      share.onclick = async () => {
        const data = { text };
        try {
          if (typeof navigator.share === "function" && (!navigator.canShare || navigator.canShare(data))) {
            await navigator.share(data);
            return;
          }
        } catch (error) {
          if (error.name === "AbortError") return;
        }
        await copyText();
      };
      if (focus) $("question").focus();
      return;
    }
    $("send").textContent = t("send");
    $("send").href = "https://wa.me/" + model.business.whatsapp + "?text=" + encodeURIComponent(text);
  } else {
    $("send").removeAttribute("href");
    const a = answers.get(s.id), multi = s.type === "multi_choice";
    $("hint").textContent = s.allow_comment ? t(multi ? "multi" : "single") + (s.required === false ? " " + t("optional") : "") : "";
    const group = el("div"); group.className = "options"; host.append(group);
    for (const opt of s.options) {
      const btn = el("button",opt[lang]); btn.type = "button"; btn.dataset.id = opt.id;
      btn.setAttribute("aria-pressed",String(a.ids.includes(opt.id)));
      btn.onclick = () => {
        const selected = a.ids.includes(opt.id);
        a.ids = selected ? a.ids.filter(id => id !== opt.id) : multi ? [...a.ids,opt.id] : [opt.id];
        if (s.id === "sleepers" && a.ids.length) {
          page++;
          render(true);
          return;
        }
        for (const b of group.children) b.setAttribute("aria-pressed",String(a.ids.includes(b.dataset.id)));
        $("error").textContent = "";
      };
      group.append(btn);
    }
    if (s.allow_comment) {
      const box = el("textarea"); box.dir = "auto"; box.rows = 2; box.maxLength = 320; box.value = a.comment;
      box.oninput = () => { a.comment = box.value; $("error").textContent = ""; };
      addField(host,"comment",t("comment"),box);
    }
    for (const f of s.fields ?? []) {
      const input = el("input"); input.type = f.type; input.required = f.required;
      input.autocomplete = f.type === "tel" ? "tel" : "name";
      input.dir = f.type === "tel" ? "ltr" : "auto"; input.maxLength = f.type === "tel" ? 32 : 80;
      input.value = contact[f.id] ?? "";
      input.oninput = () => { contact[f.id] = input.value; input.setCustomValidity(""); };
      addField(host,f.id,f.label[lang],input);
    }
  }
  if (focus) $("question").focus();
}
$("form").onsubmit = e => {
  e.preventDefault();
  const s = activeSteps()[page]; if (!s) return;
  const a = answers.get(s.id);
  if (s.required !== false && !a.ids.length && !a.comment.trim()) {
    $("error").textContent = t(s.allow_comment ? "choose" : "method"); return;
  }
  if (s.fields) {
    if (!contact.name?.trim()) { $("name").value = ""; $("name").reportValidity(); return; }
    const digits = contact.phone.replace(/[\s().-]/g,"");
    if (!/^\+?\d{7,15}$/.test(digits)) {
      const input = $("answers").querySelector('[type="tel"]');
      input.setCustomValidity(t("invalid")); input.reportValidity(); return;
    }
  }
  page++; render(true);
};
$("back").onclick = () => { if (page) { page--; render(true); } };
for (const code of Object.keys(copy)) $(code).onclick = () => { if (model) { lang = code; render(); } };
try {
  const r = await fetch(new URL("../templates/mattress-delta-forma.json", import.meta.url), { cache: "no-store" });
  if (!r.ok) throw Error(r.status);
  model = await r.json();
  for (const s of model.steps) {
    answers.set(s.id,{ids:[],comment:""});
    if (s.personal) answers.set(s.id + "_2",{ids:[],comment:""});
  }
  render();
} catch {
  $("form").hidden = true;
  $("title").textContent = "Не удалось загрузить анкету. Обновите страницу. / טעינת השאלון נכשלה. נסו לרענן את הדף.";
}