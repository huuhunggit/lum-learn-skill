/*
 * LỤM LEARN SKILL — Cấu hình đóng gói mặc định
 * Đã gắn sẵn Web App URL thật. Cố tình để trống defaultJoinCode để người lạ
 * không thể tự tạo Workspace khi chưa có Join Code hoặc link mời #join=.
 */
(function (root) {
  root.LUM_DEFAULT_CONFIG = {
    webhookUrl: "https://script.google.com/macros/s/AKfycbzey2JFWXICdZt8TvIg1LI5fO_BGDBbVxlDOLKLQmyyZuU2mQ9heVn9ZSVdoL7SyJY1/exec",
    defaultJoinCode: ""
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
