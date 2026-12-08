(function () {
  const { h, h3, p, ul, note, warn, table } = window.B;
  const { file, where } = window.BLOG;

  Object.assign(window.LESSONS, {

    /* ═════════════════════════ BƯỚC 7 ═════════════════════════ */
    '78-7': {
      time: '150 phút', level: 'Tổng hợp', project: true,
      goals: [
        'Thêm bình luận dưới bài đã đăng, với quy tắc "ai xoá được bình luận" gồm ba vai trò',
        'Không để bài nháp lộ ra qua đường bình luận (cùng một 404 cho "nháp" và "không tồn tại")',
        'Hiểu vì sao API trả nguyên văn nội dung bình luận và XSS là việc của chỗ hiển thị',
        'Phân trang bình luận có trần kích thước và chứng minh không N+1 (lại)',
      ],
      blocks: [
        where('step-07', 'Sau bước này: 129 test xanh.'),
        ...window.BLOG.handsOn('step-07'),

        h('1. Bình luận là nội dung do người lạ viết'),
        p('Bình luận là nơi đầu tiên nội dung <em>không đáng tin</em> đi vào hệ thống. Ba câu hỏi cần trả lời ngay từ thiết kế:'),
        table(['Câu hỏi', 'Quyết định', 'Nơi thực thi'], [
          ['Bình luận được đặt ở đâu?', 'Chỉ dưới bài <strong>đã đăng</strong>', '<code>publishedPost()</code> trong <code>CommentService</code>'],
          ['Ai được xoá?', 'Tác giả bình luận, <strong>tác giả bài viết</strong> (kiểm duyệt dưới bài của mình) hoặc quản trị viên', '<code>CommentService.delete</code>'],
          ['Nội dung độc hại (<code>&lt;script&gt;</code>) thì sao?', 'Lưu và trả <strong>nguyên văn dạng JSON</strong>; không bao giờ trả <code>text/html</code>', 'Test + trách nhiệm của client khi hiển thị'],
        ]),

        h('2. Dịch vụ'),
        file('step-07', 'src/main/java/com/acme/blog/comment/CommentService.java', { from: 'public CommentResponse add', to: 'public PageResponse<CommentResponse> list' }),
        ul([
          'Tác giả bình luận là <code>me.id()</code> từ token: client không gửi được <code>authorId</code> (<code>CommentRequest</code> chỉ có <code>body</code>).',
          '<code>users.getReferenceById(me.id())</code> chỉ tạo tham chiếu, không truy vấn người dùng: ta đã biết người này tồn tại vì token hợp lệ.',
          'Sau <code>saveAndFlush</code> ta nạp lại bằng <code>findWithPostAndAuthorsById</code> để phản hồi có đủ thông tin tác giả mà không dính lazy-loading ngoài giao dịch.',
        ]),
        file('step-07', 'src/main/java/com/acme/blog/comment/CommentService.java', { from: 'Bình luận chỉ tồn tại dưới bài' }),
        note('<strong>Một 404 cho hai tình huống</strong>: bài nháp và bài không tồn tại cùng ném <code>post-not-found</code>. Nếu bài nháp trả 403 hay 400 thì người lạ dò ra được "id này là một bài nháp có thật". Cùng ADR-0003 ở bước 5.'),

        h3('Đọc danh sách và xoá'),
        file('step-07', 'src/main/java/com/acme/blog/comment/CommentService.java', { from: 'public PageResponse<CommentResponse> list', to: '    /**' }),
        file('step-07', 'src/main/java/com/acme/blog/comment/CommentService.java', { from: 'public void delete', to: 'Bình luận chỉ tồn tại dưới bài' }),
        p('Quy tắc xoá là một biểu thức gồm ba vế <code>||</code>. Người không thuộc ba nhóm đó nhận <strong>403</strong> (không phải 404) vì bình luận dưới bài công khai ai cũng đọc được: không có gì cần giấu.'),
        file('step-07', 'src/main/java/com/acme/blog/comment/CommentRepository.java', { from: '/** Danh sách bình luận của một bài' }),
        p('Danh sách dùng <code>@EntityGraph("author")</code> (JOIN, vì quan hệ nhiều-một); truy vấn dùng cho quyết định xoá nạp luôn <code>post</code> và <code>post.author</code> trong một câu lệnh để biết "tác giả bài viết" mà không phát sinh thêm truy vấn.'),

        h('3. Controller mỏng'),
        file('step-07', 'src/main/java/com/acme/blog/comment/CommentController.java', { from: '@PostMapping("/api/posts/{postId}/comments")', to: '@DeleteMapping("/api/comments/{id}")' }),
        p('Đường dẫn <code>POST /api/posts/{postId}/comments</code> cần xác thực nhờ luật mặc định "từ chối tất cả trừ danh sách cho phép" (bước 4); <code>GET</code> bình luận được liệt kê là công khai. Không có <code>@PreAuthorize</code> ở đây vì quy tắc phụ thuộc <em>đối tượng</em> (ai viết bình luận nào), nên nằm trong dịch vụ.'),

        h('4. Test mô tả hành vi'),
        file('step-07', 'src/test/java/com/acme/blog/comment/CommentTest.java', { from: 'void htmlInACommentIsStoredAsPlainText', to: '    @Test' }),
        file('step-07', 'src/test/java/com/acme/blog/comment/CommentTest.java', { from: 'void cannotCommentOnADraftOrAnUnknownPost', to: 'void anyoneCanReadComments' }),
        file('step-07', 'src/test/java/com/acme/blog/comment/CommentTest.java', { from: 'void commentListIsPaginatedWithACapAndNoNPlusOne', to: '// ─────' }),
        file('step-07', 'src/test/java/com/acme/blog/comment/CommentTest.java', { from: 'void theCommentAuthorCanDeleteTheirOwnComment', to: 'void deletingNeedsAuthenticationAndAnExistingComment' }),
        file('step-07', 'src/test/java/com/acme/blog/comment/CommentTest.java', { from: 'void deletingAPostRemovesItsComments' }),
        p('Test cuối kiểm tra <code>ON DELETE CASCADE</code> ở <code>V1__init_schema.sql</code>: xoá bài thì bình luận biến mất theo, <strong>do CSDL thực hiện</strong> chứ không phải code Java lặp qua từng bình luận.'),

        h('5. XSS: ai chịu trách nhiệm?'),
        p('API này chỉ trả JSON (<code>Content-Type: application/json</code>), nên trình duyệt không bao giờ <em>thực thi</em> nội dung do API trả. Test <code>htmlInACommentIsStoredAsPlainText…</code> khẳng định hai điều: chuỗi <code>&lt;script&gt;alert(1)&lt;/script&gt;</code> được trả nguyên văn, và kiểu nội dung không phải <code>text/html</code>.'),
        warn('<strong>Không "làm sạch" ở API không có nghĩa là an toàn.</strong> Nơi gây ra XSS là chỗ <em>hiển thị</em>: client phải mã hoá khi chèn vào HTML (React/Vue mặc định làm việc này; <code>innerHTML</code>/<code>dangerouslySetInnerHTML</code> thì không). Lọc HTML ở server bằng regex thì sai kiểu (luôn có cách lách); nếu thật sự cần cho phép HTML/Markdown, dùng một thư viện làm sạch có danh sách cho phép và test riêng. Chọn của dự án này (ghi ở README): lưu văn bản thuần, client mã hoá.'),

        h('6. Giới hạn đã biết'),
        ul([
          'Không có sửa bình luận (chỉ thêm/xoá): giữ bề mặt tấn công nhỏ.',
          'Không có lọc từ ngữ/spam: giới hạn tần suất mới có ở đăng nhập (<code>LoginAttemptLimiter</code>, bước 4); giới hạn tần suất bình luận là bài tập.',
          '<strong>Một lệch pha nhỏ do tôi đọc ra trong mã, chưa viết test</strong>: <code>delete</code> nạp bình luận bất kể bài đang đăng hay đã gỡ công khai, nên với bình luận dưới bài đã gỡ, người lạ nhận 403 (tồn tại) thay vì 404. Họ phải đã biết UUID ngẫu nhiên của bình luận nên mức độ thấp, nhưng nó phá nhất quán "bài nháp thì mọi thứ là 404". Bài tập 3.',
        ]),

        h('7. Điểm kiểm tra'),
        ul([
          '129 test xanh; tag <code>step-07</code>.',
          'Bạn nêu được ba vai trò được xoá bình luận và vì sao tác giả bài viết nằm trong số đó.',
          'Bạn giải thích được vì sao <code>&lt;script&gt;</code> được lưu nguyên mà không gây XSS ở API, và XSS xảy ra ở đâu.',
        ]),
      ],
      summary: [
        'Chỉ bình luận dưới bài đã đăng; nháp và không tồn tại cùng 404.',
        'Xoá: tác giả bình luận, tác giả bài viết hoặc admin; người khác 403 (bình luận công khai, không có gì để giấu).',
        'API trả JSON nguyên văn, không HTML; mã hoá khi hiển thị là việc của client. Không lọc bằng regex ở server.',
        'Xoá bài kéo theo bình luận nhờ <code>ON DELETE CASCADE</code> của CSDL, có test.',
      ],
      exercises: [
        { title: 'Dựng bước 7 từ đầu', desc: 'Viết <code>CommentTest</code> TRƯỚC (đủ các ca xoá cho từng vai trò), rồi mới viết dịch vụ.', hint: 'Ma trận: bốn người (tác giả bình luận, tác giả bài, admin, người lạ) × xoá.' },
        { title: 'Giới hạn tần suất bình luận', desc: 'Mỗi người dùng tối đa 5 bình luận/phút. Tái dùng ý tưởng <code>LoginAttemptLimiter</code> của bước 4 hay tổng quát hoá nó? Trả về mã nào?', hint: '429 kèm <code>Retry-After</code>, giống bước 3.' },
        { title: 'Sửa lệch pha 404/403', desc: 'Viết test chứng minh người lạ xoá bình luận dưới bài đã gỡ công khai nhận 403 thay vì 404. Sửa <code>delete</code> để cho kết quả nhất quán, rồi giữ test.', hint: 'Bài nháp thì chỉ tác giả bài và admin mới được biết nó tồn tại.' },
        { title: 'Markdown an toàn', desc: 'Cho phép Markdown trong bình luận. Bạn render ở đâu (server hay client), dùng thư viện nào, và test XSS thế nào?', hint: 'Chạy một bộ payload XSS kinh điển qua cả đường lưu và đường hiển thị.' },
      ],
      quiz: [
        { q: 'Vì sao tác giả bài viết được xoá bình luận dưới bài của mình?', options: ['Để tiện', 'Kiểm duyệt: họ chịu trách nhiệm không gian dưới bài của mình', 'Vì JPA', 'Để nhanh'], answer: 1, explain: 'Đây là quy tắc nghiệp vụ, được viết rõ và có test; không phải ngẫu nhiên.' },
        { q: 'Vì sao API trả nguyên văn <code>&lt;script&gt;…</code> mà không thành XSS?', options: ['Vì Spring lọc', 'Vì nội dung trả về là JSON (không phải HTML); XSS xảy ra khi client chèn nó vào HTML mà không mã hoá', 'Vì CSRF', 'Vì CORS'], answer: 1, explain: 'Phòng thủ nằm ở chỗ hiển thị: mã hoá theo ngữ cảnh đầu ra.' },
        { q: 'Vì sao bài nháp và bài không tồn tại trả cùng 404?', options: ['Cho ngắn', 'Để người lạ không dò ra bài nháp nào đang tồn tại', 'Vì HTTP bắt buộc', 'Vì cache'], answer: 1, explain: 'Hai phản hồi khác nhau tạo ra "oracle" tiết lộ sự tồn tại.' },
        { q: 'Xoá bài làm biến mất bình luận nhờ cơ chế nào?', options: ['Vòng lặp Java', '<code>ON DELETE CASCADE</code> trong CSDL', 'Trigger ứng dụng', 'Cron job'], answer: 1, explain: 'Ràng buộc ở CSDL nhất quán dù ai xoá, bằng đường nào.' },
      ],
    },

    /* ═════════════════════════ BƯỚC 8 ═════════════════════════ */
    '78-8': {
      time: '210 phút', level: 'Tổng hợp', project: true,
      goals: [
        'Xây khu vực quản trị với phòng thủ chiều sâu: luật đường dẫn + <code>@PreAuthorize</code>',
        'Mọi hành động quản trị và dòng nhật ký của nó nằm trong CÙNG MỘT giao dịch',
        'Làm nhật ký kiểm toán chỉ-thêm bằng trigger của CSDL, và biết rõ nó KHÔNG chặn được những gì',
        'Khoá tài khoản có hiệu lực ngay (token cũ vô hiệu), không tự khoá mình, thao tác lặp là idempotent',
      ],
      blocks: [
        where('step-08', 'Sau bước này: 147 test xanh.'),
        ...window.BLOG.handsOn('step-08'),

        h('1. Vì sao cần nhật ký kiểm toán?'),
        p('Quản trị viên có quyền xoá bài của người khác, khoá tài khoản. Quyền lớn thì phải trả lời được: <em>ai</em> làm <em>gì</em>, <em>lúc nào</em>, <em>vì sao</em>, và <em>dấu vết đó có thể bị xoá không?</em> Bốn nguyên tắc của bước này:'),
        table(['Nguyên tắc', 'Hiện thực'], [
          ['Hành động và dấu vết không tách rời', 'Cùng một <code>@Transactional</code>: cả hai cùng xảy ra hoặc cùng không'],
          ['Phải có lý do', '<code>ReasonRequest</code>: <code>@NotBlank</code>, tối đa 500 ký tự; thiếu thì 400 và <strong>không có gì bị xoá</strong>'],
          ['Chụp lại trước khi xoá', 'Tiêu đề, tác giả được ghi vào <code>details</code> vì sau đó bài không còn nữa'],
          ['Nhật ký không sửa/xoá được', 'Trigger trong PostgreSQL: bất biến do <strong>CSDL</strong> thực thi, không chỉ dựa vào code'],
        ]),

        h('2. Bảng nhật ký và trigger'),
        file('step-08', 'src/main/resources/db/migration/V2__audit_log.sql'),
        ul([
          '<strong>Cố ý không có khoá ngoại</strong> tới <code>app_user</code>: lưu cả <code>actor_id</code> lẫn <code>actor_email</code> tại thời điểm hành động, để việc xoá hay đổi email tài khoản sau này không làm mất hay sửa lịch sử.',
          'Trigger <code>BEFORE UPDATE OR DELETE … FOR EACH ROW</code> ném lỗi: ngay cả code của ứng dụng cũng không sửa/xoá được một dòng nhật ký.',
          'Đây là <code>V2</code>: <strong>không bao giờ sửa V1</strong>; thay đổi schema luôn là migration mới (bước 11 có test canh điều này).',
        ]),
        warn('<strong>Giới hạn thật của "chỉ-thêm"</strong> (đọc kỹ, đây là chỗ hay bị nói quá):<br>• Trigger này <strong>không chặn <code>TRUNCATE</code></strong> (trigger dòng không kích hoạt). Chính <code>Db.reset</code> của test dùng điều đó để dọn dữ liệu, minh chứng ngay trong dự án.<br>• Chủ bảng hay siêu người dùng vẫn có thể <code>DROP TRIGGER</code> hoặc tắt nó.<br>• Cách làm đủ chặt cho sản xuất: tài khoản CSDL của ứng dụng chỉ có <code>INSERT, SELECT</code> trên <code>audit_log</code> (<code>REVOKE UPDATE, DELETE, TRUNCATE</code>), migration chạy bằng tài khoản khác, và nhật ký được chép sang kho ngoài chỉ-ghi. <em>Tôi chưa cấu hình và chưa kiểm chứng phần phân quyền tài khoản CSDL này trong dự án.</em><br>• Trigger đáng tin với "ai đó có thể làm hỏng nhật ký nhầm hay do lỗi ứng dụng", chưa phải với "quản trị CSDL có ác ý".'),
        file('step-08', 'src/main/java/com/acme/blog/admin/AuditLog.java', { from: 'AuditLog(UUID actorId', to: 'public UUID getId' }),
        p('Thực thể không có setter, mọi cột <code>updatable = false</code>: lớp bảo vệ thứ nhất ở Java; trigger là lớp thứ hai ở CSDL.'),

        h('3. Dịch vụ: hành động + dấu vết, một giao dịch'),
        file('step-08', 'src/main/java/com/acme/blog/admin/AdminService.java', { from: 'public void deletePost', to: 'public void deleteComment' }),
        ul([
          '<code>record(...)</code> chạy <strong>trước</strong> <code>posts.delete</code>: dữ liệu cần ghi (tiêu đề, tác giả) còn đó. Nếu <code>delete</code> lỗi, giao dịch lùi và dòng nhật ký cũng biến mất: không có dấu vết của hành động chưa xảy ra.',
          'Bài không tồn tại thì ném 404 <em>trước khi</em> ghi nhật ký: test <code>deletingAMissingPostIs404AndLeavesNoAuditTrail</code> khẳng định bảng nhật ký rỗng.',
        ]),
        file('step-08', 'src/main/java/com/acme/blog/admin/AdminService.java', { from: 'public void setUserEnabled', to: 'public PageResponse<AuditEntryResponse> auditLog' }),
        ul([
          '<strong>Không tự khoá mình</strong> (409 <code>cannot-disable-self</code>): một cú nhấp nhầm không được làm hệ thống mất quản trị viên.',
          '<strong>Idempotent</strong>: khoá một tài khoản đã khoá trả 204 mà <em>không ghi thêm dòng nhật ký</em>, vì không có gì thay đổi. Nhật ký chỉ ghi sự thật.',
        ]),
        file('step-08', 'src/main/java/com/acme/blog/admin/AdminService.java', { from: 'private void record' }),

        h('4. Controller: hai lớp phòng thủ'),
        file('step-08', 'src/main/java/com/acme/blog/admin/AdminController.java', { from: '@RestController', to: 'private final AdminService service;' }),
        file('step-08', 'src/main/java/com/acme/blog/admin/AdminController.java', { from: '@PostMapping("/users/{id}/disable")', to: '@PostMapping("/users/{id}/enable")' }),
        p('<code>/api/admin/**</code> đã bị chặn ở <code>SecurityConfig</code> bằng <code>hasRole("ADMIN")</code>; <code>@PreAuthorize</code> ở cấp lớp là <strong>lớp thứ hai</strong>: nếu ai đó lỡ sửa hay xoá luật đường dẫn, controller vẫn tự bảo vệ. Hai lớp trùng nhau là chủ ý (phòng thủ chiều sâu), và test đảm bảo cả hai cùng đứng được.'),
        note('<strong>Đánh đổi cần biết:</strong> các thao tác <code>DELETE</code> ở đây <em>có thân JSON</em> (để mang <code>reason</code>). Spring chấp nhận, nhưng một số proxy, công cụ hoặc thư viện HTTP có thể bỏ thân của <code>DELETE</code>. Phương án khác: <code>POST /api/admin/posts/{id}/removal</code> hoặc gửi lý do qua header. Dự án chọn thân JSON cho đơn giản và đã test với MockMvc; <em>tôi chưa thử qua proxy thật</em>.'),

        h('5. Khoá tài khoản có hiệu lực NGAY'),
        p('Khoá tài khoản mà token cũ vẫn dùng được 15 phút thì không phải khoá. Vì từ bước 4 quyền và trạng thái <code>enabled</code> được nạp từ CSDL ở <em>mỗi</em> request (thay vì tin các claim trong JWT), nên:'),
        file('step-08', 'src/test/java/com/acme/blog/admin/AdminTest.java', { from: 'void disablingAUserKillsTheirExistingToken', to: 'void enablingRestoresAccess' }),
        p('Cái giá: mỗi request có thêm một truy vấn người dùng (theo khoá chính, rẻ), và đây là điều ta chọn đổi lấy khả năng thu hồi tức thì mà JWT thuần không có.'),

        h('6. Test'),
        file('step-08', 'src/test/java/com/acme/blog/admin/AdminTest.java', { from: '@ParameterizedTest(name', to: 'private MvcTestResult call' }),
        p('Mỗi endpoint quản trị: khách nhận 401, người thường nhận 403. Thêm một endpoint admin mà quên bảo vệ thì dòng CSV tương ứng (bạn thêm vào) sẽ đỏ. Bước 9 mở rộng ý này thành ma trận cho <em>toàn bộ</em> API.'),
        file('step-08', 'src/test/java/com/acme/blog/admin/AdminTest.java', { from: 'void adminDeletesAPostAndTheActionIsAudited', to: 'void deletingAMissingPostIs404' }),
        file('step-08', 'src/test/java/com/acme/blog/admin/AdminTest.java', { from: 'void anAdminCannotDisableThemselves', to: 'void disablingAnUnknownUserIs404' }),
        file('step-08', 'src/test/java/com/acme/blog/admin/AdminTest.java', { from: 'void theAuditLogCanNeverBeEditedOrErasedNotEvenByTheApplicationItself' }),
        p('Test cuối chạy <code>UPDATE</code> và <code>DELETE</code> thẳng bằng <code>JdbcTemplate</code> (bỏ qua toàn bộ code ứng dụng) và khẳng định trigger từ chối. Chính nó cũng chỉ chứng minh điều trigger làm được, không phải điều ở khung cảnh báo mục 2.'),
        file('step-08', 'src/test/java/com/acme/blog/support/Db.java', { from: 'public static void reset' }),

        h('7. Hai chi tiết nhỏ nhưng đáng ghi'),
        ul([
          '<code>auditLogListsNewestFirstAndIsPaginated</code> có <code>Thread.sleep(5)</code> giữa hai hành động để <code>created_at</code> khác nhau và thứ tự "mới nhất trước" xác định. Đó là mùi test: tốt hơn là tiêm <code>MutableClock</code> (đã có từ bước 1) và tăng giờ giữa hai hành động. Bài tập 4.',
          '<code>AuditLog</code> cắt <code>details</code> ở 2000 ký tự, nhưng với giới hạn hiện có (tiêu đề ≤ 200, lý do ≤ 500, vài UUID) trường hợp này không xảy ra; nó chỉ là chốt chặn để một lỗi nhập liệu không làm hỏng việc ghi nhật ký. Ghi nhật ký không được phép là thứ làm sập thao tác quản trị vì chuỗi quá dài.',
        ]),

        h('8. Điểm kiểm tra'),
        ul([
          '147 test xanh; tag <code>step-08</code>.',
          'Bạn chạy <code>update audit_log set details=\'x\'</code> trong psql và thấy trigger từ chối; bạn cũng nói được điều gì trigger KHÔNG ngăn.',
          'Bạn giải thích được vì sao <code>record(...)</code> nằm trong cùng giao dịch với hành động.',
        ]),
      ],
      summary: [
        'Hành động quản trị và dòng nhật ký trong cùng một giao dịch; lý do bắt buộc; chụp dữ liệu trước khi xoá.',
        'Nhật ký chỉ-thêm bằng trigger ở CSDL; không chặn TRUNCATE hay chủ bảng: sản xuất cần REVOKE quyền của tài khoản ứng dụng và kho nhật ký ngoài.',
        '<code>hasRole</code> ở SecurityConfig + <code>@PreAuthorize</code> ở controller: phòng thủ chiều sâu, đều có test.',
        'Khoá tài khoản có hiệu lực tức thì vì quyền nạp từ CSDL mỗi request; không tự khoá mình; thao tác lặp không ghi nhật ký thừa.',
      ],
      exercises: [
        { title: 'Dựng bước 8 từ đầu', desc: 'Viết <code>V2__audit_log.sql</code> và test "không UPDATE/DELETE được" trước, rồi viết <code>AdminService</code>.', hint: 'Test trigger bằng <code>JdbcTemplate</code> để bỏ qua code ứng dụng.' },
        { title: 'Siết quyền tài khoản CSDL', desc: 'Tạo hai vai trò PostgreSQL: <code>blog_migrator</code> (chủ schema) và <code>blog_app</code> (chỉ <code>INSERT, SELECT</code> trên <code>audit_log</code>). Viết test (Zonky hoặc Testcontainers) chứng minh <code>blog_app</code> không <code>TRUNCATE</code> được.', hint: 'Cần hai DataSource khác nhau: một cho Flyway, một cho ứng dụng.' },
        { title: 'Bằng chứng chống sửa', desc: 'Thêm cột <code>prev_hash</code> và <code>hash</code> (SHA-256 của dòng trước + nội dung) để phát hiện nhật ký bị sửa ngầm. Cái gì vẫn không phát hiện được?', hint: 'Xoá cả đuôi chuỗi, hoặc dựng lại toàn bộ chuỗi, nếu không có điểm neo bên ngoài.' },
        { title: 'Bỏ Thread.sleep', desc: 'Sửa <code>auditLogListsNewestFirstAndIsPaginated</code> dùng <code>MutableClock</code> thay vì <code>Thread.sleep(5)</code>.', hint: 'Đồng hồ giả đã được dùng ở các test bước 4.' },
        { title: 'Phương án thay cho DELETE có thân', desc: 'Đổi <code>DELETE /api/admin/posts/{id}</code> thành <code>POST …/removal</code>. Viết lại test, cập nhật OpenAPI. Phương án nào bạn chọn và vì sao?', hint: 'Cân nhắc nghĩa HTTP, khả năng hoạt động qua proxy và tính idempotent.' },
      ],
      quiz: [
        { q: 'Vì sao dòng nhật ký phải nằm trong cùng giao dịch với hành động?', options: ['Cho nhanh', 'Để không thể có hành động mà thiếu dấu vết, hay dấu vết của hành động chưa xảy ra', 'Vì JPA bắt buộc', 'Để tiết kiệm bộ nhớ'], answer: 1, explain: 'Tính nguyên tử: cùng thành công hoặc cùng lùi lại.' },
        { q: 'Trigger chỉ-thêm KHÔNG ngăn được điều nào sau đây?', options: ['UPDATE một dòng nhật ký', 'DELETE một dòng nhật ký', 'TRUNCATE bảng hoặc DROP TRIGGER bởi chủ bảng/siêu người dùng', 'Cả ba đều bị ngăn'], answer: 2, explain: 'Trigger dòng không bắt TRUNCATE; chủ bảng gỡ được trigger. Cần thêm phân quyền và kho ngoài.' },
        { q: 'Vì sao <code>audit_log</code> không có khoá ngoại tới <code>app_user</code>?', options: ['Quên', 'Để xoá/đổi tài khoản sau này không làm mất hay sửa lịch sử', 'Để nhanh', 'Vì UUID'], answer: 1, explain: 'Lịch sử phải độc lập với vòng đời của tài khoản.' },
        { q: 'Vì sao khoá tài khoản có hiệu lực ngay dù token còn hạn?', options: ['Token bị xoá khỏi trình duyệt', 'Quyền và trạng thái enabled được nạp từ CSDL ở mỗi request', 'JWT tự hết hạn', 'Do cache'], answer: 1, explain: 'Đổi lại một truy vấn khoá chính mỗi request; đó là cái giá của thu hồi tức thì.' },
        { q: 'Vì sao khoá lại một tài khoản đã khoá không ghi thêm nhật ký?', options: ['Để tiết kiệm đĩa', 'Vì không có gì thay đổi; nhật ký chỉ nên ghi sự thật', 'Do lỗi', 'Vì 204'], answer: 1, explain: 'Thao tác idempotent: kết quả như nhau và không tạo nhiễu trong nhật ký.' },
      ],
    },

  });
})();
