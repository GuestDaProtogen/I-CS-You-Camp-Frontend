/* ==========================================================================
   The camp application form: sections, fields and questions.
   register/, profile/ and admin/ all read this, so a change here shows up
   everywhere (form, summary, admin detail and CSV export).

   field: { id, label, type, required, options, hint, placeholder, width, rows,
            maxLength, code, showIf: { otherFieldId: value }, check: "phone" | "youtube" }
   type:  text | tel | url | select | textarea | radio | checkboxes | consent
   width: s | m | l (desktop grid: quarter / half / full)

   The coding and attitude questions are a first draft: the staff should review them.
   ========================================================================== */

window.CAMP_FORM = (function () {
  var tracks = [
    ["ai", "AI"],
    ["web", "WEB DEV"],
    ["game", "GAME DEV"],
    ["iot", "IOT"],
    ["cyber", "CYBER SECURITY"]
  ];

  var long = function (id, label, extra) {
    var f = { id: id, label: label, type: "textarea", rows: 4, maxLength: 1000, required: true, width: "l" };
    for (var k in extra) f[k] = extra[k];
    return f;
  };

  return {
    tracks: tracks,
    sections: [
      {
        id: "personal",
        title: "ข้อมูลส่วนตัว",
        en: "ABOUT YOU",
        fields: [
          { id: "prefix", label: "คำนำหน้า", type: "select", options: ["นาย", "นางสาว", "เด็กชาย", "เด็กหญิง", "ไม่ระบุ"], required: true, width: "s" },
          { id: "firstName", label: "ชื่อ", type: "text", required: true, width: "s", autocomplete: "given-name", maxLength: 60 },
          { id: "lastName", label: "นามสกุล", type: "text", required: true, width: "m", autocomplete: "family-name", maxLength: 60 },
          { id: "nickname", label: "ชื่อเล่น", type: "text", required: true, width: "s", maxLength: 30 },
          { id: "grade", label: "ระดับชั้น", type: "select", options: ["ม.4", "ม.5", "ม.6", "ปวช.", "เทียบเท่า ม.ปลาย (อื่นๆ)"], required: true, width: "s", hint: "ปีการศึกษา 2569" },
          { id: "school", label: "โรงเรียน / สถานศึกษา", type: "text", required: true, width: "m", maxLength: 120 },
          { id: "province", label: "จังหวัด", type: "text", required: true, width: "s", maxLength: 40 },
          { id: "phone", label: "เบอร์โทรศัพท์ของน้อง", type: "tel", required: true, width: "s", check: "phone", placeholder: "08x-xxx-xxxx", autocomplete: "tel" },
          { id: "line", label: "LINE ID (ถ้ามี)", type: "text", width: "s", maxLength: 40 }
        ]
      },
      {
        id: "guardian",
        title: "ผู้ปกครองและสุขภาพ",
        en: "GUARDIAN & HEALTH",
        fields: [
          { id: "parentName", label: "ชื่อ-นามสกุลผู้ปกครอง", type: "text", required: true, width: "m", maxLength: 120 },
          { id: "parentRelation", label: "เกี่ยวข้องเป็น", type: "select", options: ["บิดา", "มารดา", "ผู้ปกครองตามกฎหมาย", "ญาติ", "อื่นๆ"], required: true, width: "s" },
          { id: "parentPhone", label: "เบอร์โทรศัพท์ผู้ปกครอง", type: "tel", required: true, width: "s", check: "phone", placeholder: "08x-xxx-xxxx",
            hint: "พี่ๆ จะติดต่อเบอร์นี้เมื่อมีเรื่องสำคัญหรือกรณีฉุกเฉินระหว่างค่าย" },
          { id: "food", label: "ข้อจำกัดด้านอาหาร", type: "radio", required: true, width: "l",
            options: [["none", "ไม่มี"], ["vegetarian", "มังสวิรัติ / เจ"], ["halal", "อาหารฮาลาล"], ["other", "แพ้อาหาร / อื่นๆ"]] },
          { id: "foodNote", label: "ระบุอาหารที่แพ้หรือข้อจำกัดเพิ่มเติม", type: "text", required: true, width: "l", maxLength: 200, showIf: { food: "other" } },
          { id: "medical", label: "โรคประจำตัว / ยาที่แพ้ / ยาที่ใช้ประจำ", type: "textarea", rows: 2, width: "l", maxLength: 500, hint: "ถ้าไม่มีเว้นว่างไว้ได้" },
          { id: "shirt", label: "ไซส์เสื้อค่าย", type: "radio", required: true, width: "l", options: ["S", "M", "L", "XL", "2XL"],
            hint: "รอบอกโดยประมาณ S 36″ · M 38″ · L 40″ · XL 42″ · 2XL 44″" }
        ]
      },
      {
        id: "interest",
        title: "สายที่สนใจ",
        en: "INTEREST",
        fields: [
          { id: "tracks", label: "สนใจสายไหนบ้าง (เลือกได้มากกว่า 1 สาย)", type: "checkboxes", options: tracks, required: true, width: "l",
            hint: "ตอบตามที่สนใจได้เลย ในค่ายน้องจะได้ลองทุกสายอยู่แล้ว" },
          { id: "experience", label: "เคยลองเขียนโปรแกรมหรือทำโปรเจกต์ด้านเทคโนโลยีมาก่อนไหม? เล่าให้ฟังหน่อย", type: "textarea", rows: 3, width: "l", maxLength: 600,
            hint: "ไม่เคยเลยก็ไม่เป็นไร ค่ายนี้ไม่ต้องมีพื้นฐานมาก่อน" }
        ]
      },
      {
        id: "logic",
        title: "คำถามชวนคิด",
        en: "5 CODING QUESTIONS",
        intro: "ไม่ต้องเคยเขียนโค้ดมาก่อนก็ตอบได้ พี่ๆ อยากเห็นวิธีคิดมากกว่าคำตอบที่ถูกเป๊ะ เขียนอธิบายสั้นๆ ว่าคิดอย่างไร",
        fields: [
          long("q1", "1. ถ้าต้องสอนหุ่นยนต์ที่ทำตามคำสั่ง “ตรงตัวอักษร” ทุกคำ ให้ต้มบะหมี่กึ่งสำเร็จรูป 1 ซอง น้องจะเขียนขั้นตอนอย่างไร?", { rows: 5 }),
          long("q2", "2. ตัวเลขถัดไปของลำดับ 2, 6, 12, 20, 30, … คืออะไร และน้องสังเกตรูปแบบได้อย่างไร?", { rows: 3 }),
          long("q3", "3. รหัสผ่านตัวเลข 4 หลัก (แต่ละหลักเป็น 0–9) ตั้งได้ทั้งหมดกี่แบบ? ถ้าเพิ่มเป็น 6 หลัก จะมีแบบให้เดาเพิ่มขึ้นกี่เท่า?", { rows: 3 }),
          long("q4", "4. เมื่อโปรแกรมด้านล่างทำงานจบ จะแสดงค่า x เท่าไร? อธิบายทีละรอบ", { rows: 4, code: "x = 1\nทำซ้ำ 5 รอบ:\n    x = x × 2\nแสดงค่า x" }),
          long("q5", "5. เกมทายเลข 1–100 ที่คนคิดเลขตอบได้แค่ “มากไป” หรือ “น้อยไป” ต้องทายอย่างน้อยกี่ครั้งจึงจะมั่นใจว่าทายถูกแน่นอนทุกกรณี? ใช้วิธีไหน?", { rows: 4 })
        ]
      },
      {
        id: "attitude",
        title: "คำถามทัศนคติ",
        en: "5 ATTITUDE QUESTIONS",
        intro: "ไม่มีคำตอบที่ถูกหรือผิด เล่าด้วยภาษาของน้องเองได้เลย",
        fields: [
          long("a1", "1. ทำไมถึงอยากมาค่ายหลังจอ Com Sci และคาดหวังอะไรจากค่ายนี้?"),
          long("a2", "2. เล่าถึงสิ่งหนึ่งที่เคยตั้งใจทำแต่ยังไม่สำเร็จ น้องรับมือกับมันอย่างไร และได้เรียนรู้อะไร?"),
          long("a3", "3. ถ้าต้องทำงานกลุ่มกับเพื่อนที่เพิ่งรู้จัก แล้วความคิดเห็นไม่ตรงกัน น้องจะทำอย่างไร?"),
          long("a4", "4. ถ้าใช้เทคโนโลยีแก้ปัญหาได้ 1 อย่างในชีวิตประจำวันหรือในชุมชนของน้อง จะเลือกแก้ปัญหาอะไร ด้วยวิธีไหน?"),
          long("a5", "5. นอกจากเรื่องเรียน น้องชอบทำอะไรในเวลาว่าง และสิ่งนั้นบอกอะไรเกี่ยวกับตัวน้องบ้าง?")
        ]
      },
      {
        id: "video",
        title: "คลิปแนะนำตัว",
        en: "INTRO VIDEO",
        intro: "อัดคลิปแนะนำตัวยาวไม่เกิน 2 นาที อัปโหลดขึ้น YouTube (ตั้งค่าเป็น “ไม่เป็นสาธารณะ / Unlisted” ได้) แล้วนำลิงก์มาวางที่นี่",
        fields: [
          { id: "video", label: "ลิงก์คลิปบน YouTube", type: "url", required: true, width: "l", check: "youtube", placeholder: "https://youtu.be/…",
            hint: "เช็กให้แน่ใจว่าเปิดลิงก์นี้ในหน้าต่างไม่ระบุตัวตนแล้วยังดูได้" }
        ]
      },
      {
        id: "confirm",
        title: "ยืนยันข้อมูล",
        en: "CONFIRM",
        fields: [
          { id: "consentParent", type: "consent", required: true, width: "l", label: "ผู้ปกครองรับทราบและอนุญาตให้เข้าร่วมค่าย" },
          { id: "consentDates", type: "consent", required: true, width: "l", label: "สามารถเข้าร่วมค่ายได้ครบทั้ง 3 วัน 2 คืน (20–22 กุมภาพันธ์ 2570)" },
          { id: "consentData", type: "consent", required: true, width: "l", label: "ยินยอมให้ทีมงานใช้ข้อมูลในใบสมัครนี้เพื่อการคัดเลือกและการจัดค่ายเท่านั้น" },
          { id: "consentTrue", type: "consent", required: true, width: "l", label: "ข้อมูลทั้งหมดเป็นความจริง และตอบคำถามด้วยตัวเอง" }
        ]
      }
    ],

    /* ---------- shared helpers ---------- */

    // every field, flat
    fields: function () {
      var out = [];
      this.sections.forEach(function (s) { s.fields.forEach(function (f) { out.push(f); }); });
      return out;
    },

    // is this field shown for these answers?
    visible: function (field, data) {
      if (!field.showIf) return true;
      return Object.keys(field.showIf).every(function (k) { return (data || {})[k] === field.showIf[k]; });
    },

    // option list → [[value, label]]
    options: function (field) {
      return (field.options || []).map(function (o) { return Array.isArray(o) ? o : [o, o]; });
    },

    // human-readable answer
    display: function (field, value) {
      if (field.type === "consent") return value ? "✓ ยืนยันแล้ว" : "–";
      if (value == null || value === "" || (Array.isArray(value) && !value.length)) return "–";
      var opts = this.options(field);
      var label = function (v) {
        var hit = opts.filter(function (o) { return o[0] === v; })[0];
        return hit ? hit[1] : v;
      };
      return Array.isArray(value) ? value.map(label).join(", ") : String(label(value));
    },

    // "" when fine, otherwise the message to show
    check: function (field, value, data) {
      if (!this.visible(field, data)) return "";
      var empty = value == null || value === "" || value === false || (Array.isArray(value) && !value.length);
      if (empty) {
        if (!field.required) return "";
        if (field.type === "consent") return "กรุณาติ๊กยืนยันข้อนี้";
        if (field.type === "checkboxes") return "เลือกอย่างน้อย 1 ข้อ";
        if (field.type === "select" || field.type === "radio") return "กรุณาเลือก";
        return "กรุณากรอกข้อนี้";
      }
      if (field.maxLength && typeof value === "string" && value.length > field.maxLength) {
        return "ยาวเกิน " + field.maxLength + " ตัวอักษร";
      }
      if (field.check === "phone" && !/^0\d{8,9}$/.test(String(value).replace(/[\s-]/g, ""))) {
        return "เบอร์โทรศัพท์ไม่ถูกต้อง (ตัวเลข 9–10 หลัก ขึ้นต้นด้วย 0)";
      }
      if (field.check === "youtube" && !this.youtubeId(value)) {
        return "ต้องเป็นลิงก์ YouTube เช่น https://youtu.be/… หรือ https://www.youtube.com/watch?v=…";
      }
      return "";
    },

    youtubeId: function (link) {
      var m = String(link || "").trim().match(
        /^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})(?:[?&#/].*)?$/
      );
      return m ? m[1] : "";
    }
  };
})();
