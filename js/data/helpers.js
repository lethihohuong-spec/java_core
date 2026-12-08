/* Trợ giúp dựng nội dung bài học. Dùng chung cho mọi giai đoạn. */
window.LESSONS = window.LESSONS || {};

window.B = (function () {
  const J = String.raw; // giữ nguyên dấu \ trong code Java
  // Trong template literal không viết được "${": dùng "§{" rồi đổi lại ở đây.
  const trim = (s) => s.replace(/^\r?\n/, '').replace(/\s+$/, '').replace(/§\{/g, '$' + '{');
  return {
    J,
    h: (text) => ({ type: 'h2', text }),
    h3: (text) => ({ type: 'h3', text }),
    p: (html) => ({ type: 'p', html }),
    ul: (items) => ({ type: 'ul', items }),
    ol: (items) => ({ type: 'ol', items }),
    code: (src, o = {}) => ({ type: 'code', code: trim(src), title: o.title || '', out: o.out || '', lang: o.lang || 'java' }),
    note: (html) => ({ type: 'note', html }),
    tip: (html) => ({ type: 'tip', html }),
    warn: (html) => ({ type: 'warn', html }),
    table: (head, rows) => ({ type: 'table', head, rows }),
    // Khối gập/mở: summary là HTML ngắn, blocks là mảng khối con (thường là code).
    details: (summary, blocks) => ({ type: 'details', summary, blocks }),
  };
})();
