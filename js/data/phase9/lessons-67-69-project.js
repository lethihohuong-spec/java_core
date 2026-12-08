(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 67 ───────────────────────── */
    67: {
      time: '180 phút', level: 'Nâng cao',
      goals: [
        'Hiểu các khái niệm cốt lõi của Kubernetes: Pod, Deployment, Service, ConfigMap, Secret, Ingress, HPA',
        'Viết manifest triển khai Library API đúng cách: probes, tài nguyên, graceful shutdown, cấu hình, bảo mật',
        'Cấu hình Spring Boot cho Kubernetes: liveness/readiness, shutdown, cấu hình qua ConfigMap/Secret, JVM trong container',
        'Thực hiện rolling update, rollback, mở rộng thủ công và tự động; chẩn đoán sự cố cơ bản bằng kubectl',
      ],
      blocks: [
        h('1. Kubernetes giải quyết vấn đề gì?'),
        p('Docker chạy một container. Hệ thống thật cần: chạy <em>nhiều bản sao</em>, <em>tự khởi động lại</em> khi sập, <em>phân phối tải</em>, <em>cập nhật không gián đoạn</em>, <em>mở rộng theo tải</em>, quản lý cấu hình và bí mật. <strong>Kubernetes (K8s)</strong> là hệ thống điều phối container làm các việc đó: bạn khai báo <strong>trạng thái mong muốn</strong> ("chạy 3 bản sao của image này"), và K8s liên tục điều chỉnh thực tế cho khớp.'),
        table(['Khái niệm', 'Là gì'], [
          ['<strong>Pod</strong>', 'Đơn vị nhỏ nhất: một (hoặc vài) container chạy cùng nhau, chia sẻ mạng. Pod là <em>tạm thời</em>: có thể bị xoá/tạo lại bất cứ lúc nào'],
          ['<strong>Deployment</strong>', 'Mô tả "chạy N Pod từ template này", quản lý cập nhật cuốn chiếu và rollback'],
          ['<strong>Service</strong>', 'Địa chỉ ổn định + cân bằng tải tới các Pod (Pod đến rồi đi nhưng Service giữ nguyên)'],
          ['<strong>ConfigMap / Secret</strong>', 'Cấu hình / bí mật đặt ngoài image, nạp vào Pod bằng biến môi trường hoặc file'],
          ['<strong>Ingress</strong> (hoặc Gateway API)', 'Định tuyến HTTP(S) từ ngoài cụm vào Service theo tên miền/đường dẫn'],
          ['<strong>HPA</strong>', 'Horizontal Pod Autoscaler: tự tăng/giảm số Pod theo CPU hoặc metric khác'],
          ['<strong>Namespace</strong>', 'Phân vùng logic trong cụm (dev, staging, team-a)'],
        ]),
        code(J`
Internet ─► Ingress ─► Service "library-api" ─┬─► Pod library-api-7d9f-abc  (container: library-api:1.4.2)
                       (cân bằng tải)         ├─► Pod library-api-7d9f-def
                                              └─► Pod library-api-7d9f-ghi          ◄── Deployment giữ đúng 3 Pod
                                                      │ đọc cấu hình từ ConfigMap / Secret
`, { lang: 'text' }),
        tip('Để thực hành trên máy: <strong>kind</strong>, <strong>minikube</strong>, <strong>k3d</strong> hoặc Kubernetes trong Docker Desktop tạo một cụm cục bộ chỉ bằng một lệnh. Tất cả manifest trong bài chạy được ở đó. Công cụ dòng lệnh là <code>kubectl</code>.'),

        h('2. Deployment cho Library API'),
        code(J`
apiVersion: apps/v1
kind: Deployment
metadata:
  name: library-api
  labels: { app: library-api }
spec:
  replicas: 3
  selector:
    matchLabels: { app: library-api }                 # phải khớp labels của template; KHÔNG sửa được sau khi tạo
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxUnavailable: 0, maxSurge: 1 } # thêm 1 Pod mới rồi mới bớt Pod cũ: không giảm năng lực khi cập nhật
  template:
    metadata:
      labels: { app: library-api }
    spec:
      terminationGracePeriodSeconds: 45               # thời gian tối đa từ lúc nhận lệnh dừng tới khi bị SIGKILL
      securityContext:
        runAsNonRoot: true
      containers:
        - name: library-api
          image: ghcr.io/acme/library-api:1.4.2       # TAG BẤT BIẾN (hoặc @sha256:digest), không dùng "latest"
          ports:
            - containerPort: 8080
          envFrom:
            - configMapRef: { name: library-config }  # biến môi trường không bí mật
          env:
            - name: SPRING_DATASOURCE_PASSWORD
              valueFrom:
                secretKeyRef: { name: library-secrets, key: db-password }
            - name: JAVA_TOOL_OPTIONS
              value: "-XX:MaxRAMPercentage=75"        # JVM tính heap theo giới hạn bộ nhớ của container (bài 21)
          resources:
            requests: { cpu: "500m", memory: "768Mi" }   # dùng để XẾP LỊCH Pod lên node
            limits:   { memory: "768Mi" }                # giới hạn cứng bộ nhớ (xem mục 5)
          readinessProbe:
            httpGet: { path: /actuator/health/readiness, port: 8080 }
            periodSeconds: 5
            failureThreshold: 3
          livenessProbe:
            httpGet: { path: /actuator/health/liveness, port: 8080 }
            periodSeconds: 10
            failureThreshold: 3
          startupProbe:
            httpGet: { path: /actuator/health/liveness, port: 8080 }
            periodSeconds: 5
            failureThreshold: 30                      # cho phép khởi động tối đa 30 × 5s = 150s
          lifecycle:
            preStop:
              sleep: { seconds: 10 }                  # Kubernetes 1.32+: chờ để bộ cân bằng tải ngừng gửi request tới Pod này
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true              # xem lưu ý về thư mục tạm bên dưới
            capabilities: { drop: ["ALL"] }
          volumeMounts:
            - { name: tmp, mountPath: /tmp }
      volumes:
        - name: tmp
          emptyDir: {}
`, { lang: 'yaml', title: 'k8s/deployment.yaml' }),
        ul([
          '<strong>Tag bất biến</strong>: <code>1.4.2</code> hoặc <code>@sha256:…</code>. Với <code>latest</code> không ai biết Pod đang chạy bản nào, và rollback không còn ý nghĩa (bài 64).',
          '<strong>Cập nhật cuốn chiếu (RollingUpdate)</strong> là mặc định: thay Pod cũ bằng Pod mới từng chút một. <code>maxUnavailable: 0</code> + <code>maxSurge: 1</code> đảm bảo luôn đủ năng lực trong lúc cập nhật; Pod mới phải <em>Ready</em> (readiness probe) thì mới bớt Pod cũ.',
          '<strong><code>readOnlyRootFilesystem</code></strong> an toàn hơn nhưng Tomcat/JVM cần ghi vào <code>/tmp</code>: mount <code>emptyDir</code> như trên. <strong>Image buildpacks</strong> đã chạy non-root; với Dockerfile tự viết, <code>runAsNonRoot</code> yêu cầu bạn có <code>USER</code> số hoặc <code>runAsUser</code> (bài 64).',
          '<strong>Tên <code>secretKeyRef</code>/<code>configMapRef</code></strong> tham chiếu tới các đối tượng bên dưới; nếu thiếu, Pod không khởi động (<code>CreateContainerConfigError</code>).',
        ]),

        h('3. Service, ConfigMap, Secret, Ingress'),
        code(J`
apiVersion: v1
kind: Service
metadata:
  name: library-api
spec:
  selector: { app: library-api }                      # chọn các Pod có label này
  ports:
    - port: 80
      targetPort: 8080
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: library-config
data:                                                 # ánh xạ vào thuộc tính Spring (bài 32)
  SPRING_PROFILES_ACTIVE: prod
  SPRING_DATASOURCE_URL: jdbc:postgresql://postgres.db.svc:5432/library
  SPRING_DATA_REDIS_HOST: redis.cache.svc
  MANAGEMENT_ENDPOINT_HEALTH_PROBES_ADD_ADDITIONAL_PATHS: "true"
---
apiVersion: v1
kind: Secret
metadata:
  name: library-secrets
type: Opaque
stringData:                                           # K8s tự mã hoá base64 khi lưu; KHÔNG commit file này lên Git
  db-password: "doi-mat-khau-that"
---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: library-api
spec:
  ingressClassName: nginx                             # tên IngressClass của cụm bạn
  rules:
    - host: library.example.com
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: library-api
                port: { number: 80 }
`, { lang: 'yaml', title: 'k8s/service-config-ingress.yaml' }),
        warn('<strong>Secret của Kubernetes chỉ là base64, không phải mã hoá.</strong> Mặc định lưu không mã hoá trong etcd. Hãy: bật mã hoá at-rest, giới hạn quyền đọc Secret bằng RBAC (quyền tối thiểu), <strong>không commit manifest Secret chứa giá trị thật</strong> (dùng Sealed Secrets, External Secrets Operator hoặc kho bí mật như Vault/cloud secret manager), và cân nhắc mount thành <em>file</em> thay vì biến môi trường.'),
        code(J`
# Mount Secret thành file, đọc bằng configtree (bài 32): an toàn hơn biến môi trường
spec:
  containers:
    - name: library-api
      volumeMounts:
        - { name: secrets, mountPath: /etc/secrets, readOnly: true }
  volumes:
    - name: secrets
      secret: { secretName: library-secrets }

# Ứng dụng: thư mục /etc/secrets/db-password trở thành thuộc tính "db-password"
spring.config.import=optional:configtree:/etc/secrets/
`, { lang: 'yaml' }),
        note('<strong>Ingress</strong> vẫn dùng được nhưng tài liệu Kubernetes ghi API này đã <em>đóng băng</em> (không bổ sung tính năng mới) và khuyến nghị <strong>Gateway API</strong> cho các nhu cầu mới. Tình trạng bảo trì của từng <em>ingress controller</em> (nginx, Traefik, HAProxy…) khác nhau: hãy kiểm tra controller bạn định dùng còn được hỗ trợ không. Các nhà cung cấp đám mây thường có bộ cân bằng tải/ingress riêng (bài 69).'),

        h('4. Spring Boot trên Kubernetes'),
        h3('Liveness và readiness'),
        p('Boot tự nhận biết đang chạy trên Kubernetes (khi có biến môi trường <code>*_SERVICE_HOST</code> và <code>*_SERVICE_PORT</code>; ghi đè bằng <code>spring.main.cloud-platform</code>) và bật sẵn hai nhóm health cho probe (bài 37):'),
        table(['Probe', 'Đường dẫn', 'Câu hỏi', 'Nếu thất bại'], [
          ['<strong>liveness</strong>', '<code>/actuator/health/liveness</code>', 'Ứng dụng còn "sống" hay đã kẹt không cứu được?', 'Kubernetes <strong>khởi động lại</strong> container'],
          ['<strong>readiness</strong>', '<code>/actuator/health/readiness</code>', 'Sẵn sàng nhận traffic chưa?', 'Pod <strong>bị gỡ khỏi Service</strong> (không nhận request), không bị giết'],
          ['<strong>startup</strong>', '(thường trỏ vào liveness)', 'Đã khởi động xong chưa?', 'Chặn liveness/readiness cho tới khi đạt; hết lượt thì khởi động lại'],
        ]),
        ul([
          '<strong>Liveness KHÔNG được phụ thuộc hệ thống ngoài</strong> (DB, Kafka, API khác). Nếu DB chậm mà liveness thất bại, Kubernetes khởi động lại <em>mọi</em> Pod cùng lúc: sự cố nhỏ thành sập dây chuyền. Chỉ kiểm tra trạng thái nội tại của ứng dụng.',
          '<strong>Readiness</strong> có thể bao gồm phụ thuộc cần thiết để phục vụ (đây là lựa chọn có chủ đích): <code>management.endpoint.health.group.readiness.include=readinessState,db</code>. Cân nhắc kỹ: nếu DB chết mà readiness thất bại, tất cả Pod ngừng nhận traffic cùng lúc.',
          'Trạng thái của Boot: lúc khởi động readiness <code>REFUSING_TRAFFIC</code>, khi sẵn sàng <code>ACCEPTING_TRAFFIC</code>, và <strong>khi graceful shutdown readiness chuyển về <code>REFUSING_TRAFFIC</code></strong> để Kubernetes ngừng gửi traffic tới Pod đang tắt.',
          'Nếu dùng <strong>cổng quản trị riêng</strong> (<code>management.server.port</code>), một probe tới cổng đó có thể thành công dù cổng ứng dụng hỏng. Bật <code>management.endpoint.health.probes.add-additional-paths=true</code> để probe có mặt ngay trên cổng chính (<code>/livez</code>, <code>/readyz</code>) và trỏ probe vào đó.',
          '<strong>Startup probe</strong> không bắt buộc với Boot (vì readiness đã thất bại cho tới khi khởi động xong), nhưng hữu ích khi khởi động chậm (<code>failureThreshold × periodSeconds</code> = thời gian khởi động tối đa).',
        ]),
        h3('Graceful shutdown'),
        code(J`
Kubernetes quyết định dừng Pod
 ├─ Pod bị gỡ khỏi Service (nhưng bộ cân bằng tải có thể mất vài giây mới biết)  ◄── request vẫn có thể đến!
 ├─ chạy preStop: sleep 10s                      ← chờ cho việc gỡ lan toả tới mọi nơi
 ├─ gửi SIGTERM tới JVM → Spring graceful shutdown: ngừng nhận request mới, đợi request đang xử lý (tối đa timeout-per-shutdown-phase)
 └─ hết terminationGracePeriodSeconds → SIGKILL (giết cứng)
`, { lang: 'text', title: 'Chuỗi sự kiện khi dừng Pod' }),
        code(J`
server:
  shutdown: graceful                       # đã là mặc định với Tomcat/Jetty/Reactor Netty
spring:
  lifecycle:
    timeout-per-shutdown-phase: 25s        # thời gian tối đa đợi request đang xử lý hoàn tất
`, { lang: 'yaml' }),
        ul([
          'Các hệ con tắt <strong>song song</strong>, nên request vẫn có thể tới Pod đã bắt đầu tắt. Tài liệu Boot khuyên cấu hình <strong><code>preStop</code> sleep</strong> (ít nhất bằng thời gian xử lý request dài nhất) chứ <em>đừng chỉ dựa vào graceful shutdown của Boot</em>.',
          'Trước Kubernetes 1.32 (không có <code>sleep</code> gốc): <code>preStop: exec: command: ["sh", "-c", "sleep 10"]</code> và container phải có shell (run image <code>tiny</code> thì không có).',
          '<strong>Quan hệ thời gian:</strong> <code>terminationGracePeriodSeconds</code> phải đủ cho <code>preStop sleep</code> + <code>timeout-per-shutdown-phase</code> + biên an toàn (ví dụ 10 + 25 + 10 = 45 s như manifest ở trên). Nếu không đủ, K8s SIGKILL giữa chừng: người dùng nhận lỗi.',
          'Mặc định K8s chờ 30 s sau SIGTERM. Nhớ: SIGTERM phải <em>tới được JVM</em> (<code>ENTRYPOINT</code> dạng mảng, bài 64).',
        ]),
        h3('Cấu hình và logging'),
        ul([
          'Biến môi trường ánh xạ thuộc tính Spring: <code>SPRING_DATASOURCE_URL</code> ↔ <code>spring.datasource.url</code>, <code>MANAGEMENT_ENDPOINT_HEALTH_PROBES_ADD_ADDITIONAL_PATHS</code> ↔ <code>management.endpoint.health.probes.add-additional-paths</code> (bài 32).',
          'ConfigMap/Secret có thể được <strong>mount thành file</strong> và import bằng <code>spring.config.import=optional:configtree:/etc/config/</code>: tên file = tên thuộc tính.',
          '<strong>Log ra stdout dạng JSON</strong> (bài 37, 62): nền tảng thu gom (agent chạy trên mỗi node). Không ghi log vào file trong container.',
          'Boot 4 vẫn cho phép dùng thư viện <em>Spring Cloud Kubernetes</em> để đọc ConfigMap trực tiếp từ API server; đó là dự án riêng, hãy cân nhắc: dùng biến môi trường/file mount thường là đủ và đơn giản hơn.',
        ]),

        h('5. Tài nguyên: requests, limits và JVM'),
        table(['', 'requests', 'limits'], [
          ['<strong>Ý nghĩa</strong>', 'Lượng K8s <em>đảm bảo</em> và dùng để <strong>xếp lịch</strong> Pod lên node', 'Mức <strong>tối đa</strong> container được dùng'],
          ['<strong>CPU</strong>', 'Phần chia CPU khi tranh chấp', 'Vượt thì bị <strong>throttle</strong> (làm chậm), không bị giết'],
          ['<strong>Bộ nhớ</strong>', 'Lượng đảm bảo', 'Vượt thì tiến trình bị <strong>OOMKill</strong> (chết)'],
        ]),
        ul([
          '<strong>Bộ nhớ:</strong> đặt <code>request = limit</code> để hành vi dự đoán được. JVM dùng nhiều hơn heap (metaspace, luồng, bộ đệm trực tiếp, code cache): với <code>-XX:MaxRAMPercentage=75</code> còn ~25% cho phần ngoài heap (bài 21). Pod bị <code>OOMKilled</code> mà heap vẫn bình thường nghĩa là phần ngoài heap quá lớn: dùng NMT (bài 63).',
          '<strong>CPU:</strong> nhiều đội <em>không đặt</em> CPU limit (chỉ request) để tránh throttle gây tăng độ trễ đuôi; đây là cân nhắc có tranh luận, hãy đo. JVM suy ra số nhân khả dụng từ giới hạn CPU của container: giới hạn quá thấp (dưới 1–2 nhân) làm GC và pool luồng cấu hình kém.',
          '<strong>Đặt requests dựa trên đo đạc</strong> (metric thật: bài 61–62), không đoán. Request quá cao lãng phí tiền; quá thấp khiến node quá tải và Pod bị đẩy đi.',
          '<strong>Khởi động cần nhiều CPU hơn khi chạy ổn định</strong> (JIT, quét class): CPU limit chặt làm khởi động rất chậm, nhất là với probe có thời gian giới hạn.',
        ]),

        h('6. Mở rộng, cập nhật và vận hành'),
        code(J`
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: library-api
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: library-api }
  minReplicas: 3
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target: { type: Utilization, averageUtilization: 60 }      # giữ CPU trung bình ~60% so với REQUEST
`, { lang: 'yaml', title: 'k8s/hpa.yaml' }),
        ul([
          '<strong>HPA cần <code>resources.requests.cpu</code></strong>: không có request thì không tính được % sử dụng và HPA không làm gì.',
          'Mở rộng theo CPU không phải lúc nào cũng đúng cho dịch vụ I/O-bound với virtual threads (bài 58): CPU thấp mà vẫn quá tải do chờ DB. Có thể mở rộng theo metric tuỳ chỉnh (số request đang xử lý, độ trễ) qua Prometheus adapter hoặc KEDA.',
          '<strong>Mở rộng ứng dụng không có nghĩa DB mở rộng theo</strong>: thêm Pod làm tăng số kết nối tới DB (Pod × pool size, bài 58). Tính tổng số kết nối trước khi cho HPA tới 50 Pod.',
          '<strong>PodDisruptionBudget</strong> (<code>minAvailable: 2</code>): bảo đảm khi bảo trì node, K8s không tắt quá nhiều Pod của ứng dụng cùng lúc.',
        ]),
        code(J`
kubectl apply -f k8s/                                   # áp dụng mọi manifest trong thư mục
kubectl get pods -l app=library-api -w                  # theo dõi Pod
kubectl rollout status deployment/library-api           # tiến trình cập nhật cuốn chiếu
kubectl set image deployment/library-api library-api=ghcr.io/acme/library-api:1.4.3     # (hoặc đổi manifest rồi apply)
kubectl rollout undo deployment/library-api             # QUAY VỀ bản trước
kubectl rollout history deployment/library-api
kubectl scale deployment/library-api --replicas=5       # mở rộng thủ công

# Chẩn đoán
kubectl describe pod <pod>                              # sự kiện: ImagePullBackOff, CrashLoopBackOff, OOMKilled, probe thất bại…
kubectl logs <pod> --previous                           # log của lần chạy TRƯỚC (khi container vừa sập)
kubectl exec -it <pod> -- sh                            # (nếu image có shell)
kubectl debug -it <pod> --image=eclipse-temurin:25-jdk --target=library-api -- bash      # container chẩn đoán (bài 63)
kubectl top pods                                        # CPU/bộ nhớ (cần metrics-server)
kubectl port-forward svc/library-api 8080:80            # truy cập thử từ máy bạn
`, { lang: 'bash' }),
        table(['Triệu chứng', 'Thường do', 'Xem ở đâu'], [
          ['<code>ImagePullBackOff</code>', 'Sai tên/tag, registry riêng thiếu <code>imagePullSecrets</code>', '<code>kubectl describe pod</code>'],
          ['<code>CrashLoopBackOff</code>', 'Ứng dụng sập khi khởi động (cấu hình sai, DB không với tới, thiếu Secret)', '<code>kubectl logs --previous</code>'],
          ['<code>OOMKilled</code>', 'Vượt giới hạn bộ nhớ', '<code>describe pod</code> (Last State); heap/NMT (bài 63)'],
          ['Pod chạy nhưng <code>0/1 Ready</code>', 'Readiness probe thất bại (còn khởi động, phụ thuộc chưa sẵn sàng, sai đường dẫn/cổng)', '<code>describe pod</code> (sự kiện probe), <code>/actuator/health/readiness</code>'],
          ['Cập nhật bị kẹt', 'Pod mới không Ready nên K8s không bớt Pod cũ', '<code>kubectl rollout status</code>, log Pod mới'],
          ['Khởi động lại liên tục dù ứng dụng "ổn"', 'Liveness quá chặt hoặc phụ thuộc hệ thống ngoài; khởi động chậm không có startup probe', '<code>describe pod</code> (Killing: liveness probe failed)'],
        ]),
        h3('Quản lý manifest: Kustomize và Helm'),
        ul([
          '<strong>Kustomize</strong> (có sẵn trong <code>kubectl apply -k</code>): giữ một bộ manifest <em>nền</em> và các <em>overlay</em> (dev, staging, prod) chỉ ghi phần khác biệt (số bản sao, tài nguyên, tên miền, tag image). Không có ngôn ngữ template: dễ đọc.',
          '<strong>Helm</strong>: đóng gói thành <em>chart</em> có template và giá trị (<code>values.yaml</code>); phổ biến để cài phần mềm có sẵn (PostgreSQL, Kafka, Prometheus) và khi cần tham số hoá phức tạp.',
          'Với dịch vụ của chính bạn, Kustomize thường là đủ và đơn giản hơn; chọn Helm khi cần chia sẻ chart hoặc tham số hoá nhiều.',
        ]),
        note('Bài này là phần nhập môn dựa trên manifest và khuyến nghị của tài liệu Spring Boot và Kubernetes; một số YAML (Service, ConfigMap, HPA, Ingress, <code>securityContext</code>) tôi viết theo cấu trúc chuẩn của Kubernetes mà không tải từng trang tài liệu của chúng. Hãy chạy thử trên cụm cục bộ (<code>kind</code>/<code>minikube</code>) và đối chiếu <code>kubectl explain &lt;kind&gt;.spec</code> cho phiên bản K8s của bạn trước khi dùng thật.'),
      ],
      summary: [
        'Kubernetes điều phối container theo trạng thái mong muốn: Pod (tạm thời), Deployment (bản sao + cập nhật), Service (địa chỉ ổn định), ConfigMap/Secret, Ingress/Gateway API, HPA.',
        'Spring Boot: probe <code>/actuator/health/liveness</code> (không phụ thuộc hệ thống ngoài) và <code>/readiness</code>; graceful shutdown + <code>preStop sleep</code> + <code>terminationGracePeriodSeconds</code> đủ lớn.',
        'Cấu hình qua biến môi trường hoặc file mount (<code>configtree</code>); Secret chỉ base64 nên cần bảo vệ thật; log ra stdout JSON.',
        'Tài nguyên: request để xếp lịch, limit bộ nhớ gây OOMKill, CPU limit gây throttle; <code>MaxRAMPercentage</code> cho JVM; đo trước khi đặt.',
        'Vận hành: rolling update, <code>rollout undo</code>, HPA cần request CPU, <code>kubectl describe/logs --previous/debug</code> để chẩn đoán.',
      ],
      exercises: [
        { title: 'Triển khai lên cụm cục bộ', desc: 'Tạo cụm bằng <code>kind</code> hoặc <code>minikube</code>, nạp image Library API (<code>kind load docker-image</code>), áp dụng Deployment + Service + ConfigMap + Secret. Truy cập bằng <code>kubectl port-forward</code> và gọi <code>/actuator/health/readiness</code>.', hint: 'Với PostgreSQL trong cụm có thể dùng một Deployment đơn giản chỉ để học; production dùng dịch vụ DB quản lý.' },
        { title: 'Rolling update không lỗi', desc: 'Chạy <code>hey</code> liên tục vào Service trong lúc đổi image sang phiên bản mới. Đếm số request lỗi khi <em>có</em> và <em>không có</em> readiness probe, <code>preStop sleep</code>, graceful shutdown. Mục tiêu: 0 lỗi.', hint: 'Mỗi cơ chế giải quyết một nửa vấn đề: readiness cho Pod mới, preStop + graceful cho Pod cũ.' },
        { title: 'Hỏng có chủ đích', desc: 'Gây ra lần lượt: sai tag image (<code>ImagePullBackOff</code>), thiếu Secret (<code>CreateContainerConfigError</code>), giới hạn bộ nhớ quá thấp (<code>OOMKilled</code>), readiness trỏ sai cổng (<code>0/1</code>), liveness trỏ vào DB rồi tắt DB. Với mỗi lỗi ghi triệu chứng, lệnh chẩn đoán và cách sửa.', hint: 'Lỗi liveness phụ thuộc DB cho thấy tại sao điều đó nguy hiểm: khởi động lại hàng loạt.' },
        { title: 'HPA và kết nối DB', desc: 'Thêm HPA (2–8 Pod, CPU 60%), tạo tải và quan sát số Pod tăng. Tính tổng số kết nối DB tối đa (Pod × pool size) và đối chiếu với <code>max_connections</code> của PostgreSQL; điều chỉnh pool/HPA để an toàn.', hint: 'Mặc định PostgreSQL cho 100 kết nối; 8 Pod × 10 = 80 là đã sát giới hạn.' },
        { title: 'Kustomize overlay', desc: 'Tách manifest thành <code>base/</code> và hai overlay <code>dev/</code>, <code>prod/</code> (khác số bản sao, tài nguyên, tag image, tên miền). Dùng <code>kubectl apply -k</code> và <code>kubectl diff -k</code> để so sánh.', hint: '<code>images:</code> trong <code>kustomization.yaml</code> đổi tag mà không sửa manifest nền.' },
      ],
      quiz: [
        { q: 'Vì sao liveness probe không nên kiểm tra kết nối database?', options: ['Chậm', 'DB chậm làm liveness thất bại và Kubernetes khởi động lại mọi Pod cùng lúc: sự cố nhỏ thành sập dây chuyền', 'Actuator không hỗ trợ', 'Chỉ readiness mới có endpoint'], answer: 1, explain: 'Liveness chỉ nên phản ánh trạng thái nội tại; phụ thuộc ngoài thuộc về readiness (nếu có).' },
        { q: 'Để rolling update không làm rớt request, cần phối hợp những gì?', options: ['Chỉ tăng replicas', 'Readiness probe cho Pod mới, preStop sleep + graceful shutdown cho Pod cũ, và terminationGracePeriodSeconds đủ lớn', 'Chỉ dùng latest', 'Tắt probe'], answer: 1, explain: 'Pod cũ có thể vẫn nhận request vài giây sau khi bị gỡ khỏi Service; Pod mới chỉ nhận khi Ready.' },
        { q: 'Vượt giới hạn <strong>bộ nhớ</strong> (limit) thì container thế nào?', options: ['Bị làm chậm', 'Bị OOMKill (tiến trình bị giết)', 'Được tự cấp thêm', 'Không có gì'], answer: 1, explain: 'Khác với CPU (bị throttle), vượt bộ nhớ là bị giết.' },
        { q: 'Secret của Kubernetes cung cấp mức bảo vệ nào theo mặc định?', options: ['Mã hoá mạnh', 'Chỉ là base64 (che mắt), lưu không mã hoá trong etcd nếu không bật mã hoá at-rest; cần RBAC chặt và kho bí mật', 'Không thể đọc', 'Tự xoay vòng'], answer: 1, explain: 'Đừng commit Secret thật vào Git; dùng Sealed Secrets/External Secrets/Vault.' },
      ],
    },

    /* ───────────────────────── BÀI 68 ───────────────────────── */
    68: {
      time: '130 phút', level: 'Chuyên gia',
      goals: [
        'Hiểu GraalVM Native Image và Spring AOT: nó làm gì, vì sao nhanh, cái giá phải trả',
        'Build và chạy native image cho ứng dụng Spring Boot 4 (Maven, buildpacks, native test)',
        'Xử lý các giới hạn: reflection, proxy, tài nguyên bằng RuntimeHints và tracing agent',
        'Biết CRaC và AOT cache JVM như các phương án khác để giảm thời gian khởi động',
        'Quyết định có nên dùng native image cho từng ứng dụng',
      ],
      blocks: [
        h('1. Bốn cách giảm thời gian khởi động và bộ nhớ'),
        table(['Phương án', 'Ý tưởng', 'Giữ JIT/JVM?', 'Chi phí chính'], [
          ['<strong>JVM thường</strong>', 'Mặc định', 'Có', 'Khởi động vài giây, bộ nhớ lớn hơn'],
          ['<strong>AOT cache của JVM</strong> (bài 64, Java 25)', 'Lưu sẵn kết quả nạp/liên kết class từ một lần chạy huấn luyện', '<strong>Có</strong> (vẫn là JVM)', 'Rất thấp: thêm một bước build; không đổi code'],
          ['<strong>CRaC</strong> (checkpoint/restore)', 'Chụp ảnh tiến trình JVM đã khởi động (kể cả JIT đã "nóng") rồi khôi phục', 'Có', 'JDK có CRaC, chỉ Linux, xử lý tài nguyên khi checkpoint'],
          ['<strong>GraalVM Native Image</strong>', 'Biên dịch trước toàn bộ thành tệp thực thi gốc, không cần JVM', '<strong>Không</strong>', 'Build lâu, giới hạn "thế giới đóng", ràng buộc nền tảng'],
        ]),
        note('Spring Boot 4 khuyến nghị: nếu mục tiêu chỉ là khởi động nhanh hơn trên Java 25, <strong>hãy thử AOT cache trước</strong> (không đổi code, giữ nguyên hành vi JVM). Native image đáng giá khi cần khởi động tính bằng mili-giây và bộ nhớ nhỏ nhất (serverless, scale-to-zero, hàng trăm dịch vụ nhỏ).'),

        h('2. GraalVM Native Image và Spring AOT'),
        p('<strong>Native image</strong> biên dịch <em>trước khi chạy</em> (AOT) ứng dụng cùng các thư viện thành một tệp thực thi riêng cho hệ điều hành/kiến trúc đó. Theo tài liệu Spring Boot, ảnh gốc "nói chung có <strong>bộ nhớ nhỏ hơn và khởi động nhanh hơn</strong>" so với JVM; ví dụ trong tài liệu: <code>Started MyApplication in 0.08 seconds</code>.'),
        table(['Thứ', 'JVM', 'Native image'], [
          ['Khởi động', 'Giây', 'Mili-giây'],
          ['Bộ nhớ', 'Lớn hơn (JVM + metaspace + JIT)', 'Nhỏ hơn'],
          ['Triển khai', 'Cần JRE (hoặc image JRE)', 'Một tệp, không cần JVM (image có thể rất nhỏ)'],
          ['Thời gian build', 'Giây', '<strong>Phút</strong> (và tốn bộ nhớ khi build)'],
          ['Thư viện, reflection, proxy…', 'Động, linh hoạt', '<strong>Phải khai báo trước</strong> (hints)'],
          ['Chẩn đoán', 'JFR, heap dump, jcmd đầy đủ (bài 63)', 'Công cụ hạn chế hơn'],
          ['Đa nền tảng', 'Một jar chạy khắp nơi', '<strong>Không biên dịch chéo</strong>: build trên đúng nền tảng đích'],
        ]),
        note('Tài liệu Spring Boot không đưa số liệu so sánh hiệu năng đỉnh (throughput) giữa native image và JVM. Về nguyên tắc, JVM có JIT tối ưu theo hành vi lúc chạy nên sau khi "nóng" có thể có thông lượng đỉnh cao hơn trong nhiều tình huống; native image thắng ở khởi động và bộ nhớ. <strong>Hãy đo trên ứng dụng của bạn</strong> (dự án cuối giai đoạn có bảng so sánh).'),

        h('3. Spring AOT: điều xảy ra lúc build'),
        p('Spring không thể chạy theo cách "quét classpath và tạo bean lúc khởi động" trong native image. Vì thế <strong>AOT processing</strong> chạy lúc build: <em>khởi động ứng dụng tới điểm bean definition đã sẵn sàng (chưa tạo instance)</em>, rồi <strong>sinh mã nguồn Java</strong> thay cho phần phân tích <code>@Configuration</code>/<code>@Bean</code> lúc chạy, cùng các <em>hint</em> JSON cho GraalVM.'),
        ul([
          '<strong>Thế giới đóng (closed world):</strong> classpath cố định lúc build; không nạp class lười; mọi thứ trong tệp thực thi được nạp vào bộ nhớ lúc khởi động.',
          '<strong>Bean cố định lúc build:</strong> điều kiện (<code>@ConditionalOnProperty</code>, thuộc tính <code>.enabled</code>) và <code>@Profile</code> được <em>đánh giá lúc build</em>, nên không thể đổi bằng thuộc tính lúc chạy theo cách làm thay đổi việc bean có được tạo hay không.',
          '<strong>Reflection, tài nguyên, serialization, proxy động, JNI</strong> phải được khai báo (hints) vì analysis tĩnh không thấy chúng. Spring tự sinh phần lớn; phần còn lại bạn bổ sung (mục 5).',
          'Đầu ra: mã nguồn sinh ra, bytecode proxy, và các file <code>reflect-config.json</code>, <code>resource-config.json</code>, <code>proxy-config.json</code>, <code>serialization-config.json</code>, <code>jni-config.json</code> trong <code>META-INF/native-image/…</code>.',
        ]),
        code(J`
# Chạy thử AOT đã sinh ra TRÊN JVM (không cần GraalVM): bắt lỗi AOT sớm, nhanh
./mvnw -Pnative package
java -Dspring.aot.enabled=true -jar target/library-api-1.0.0.jar
`, { lang: 'bash' }),
        h3('Khuyến nghị viết code thân thiện AOT'),
        ul([
          'Khai báo bean với <strong>kiểu cụ thể</strong> (không chỉ interface) và tránh bean định nghĩa bằng lambda/method reference làm instance supplier; tránh <code>registerSingleton()</code> động.',
          'Nếu có nhiều constructor, đánh dấu constructor ưu tiên bằng <code>@Autowired</code>; tránh phụ thuộc vòng (dùng <code>@Lazy</code>/<code>ObjectProvider</code>).',
          'Với JPA, khai báo bean <code>PersistenceManagedTypes</code>.',
          '<code>@ConfigurationProperties</code> có đối tượng lồng nhau không phải lớp trong thì phải gắn <code>@NestedConfigurationProperty</code> (kể cả tham số record) và dùng getter/setter công khai (bài 32).',
          'Không phải thư viện nào cũng hỗ trợ native image: kiểm tra trước (wiki của Spring Boot về GraalVM và kho reachability metadata của GraalVM).',
        ]),

        h('4. Build native image'),
        p('<strong>Yêu cầu (Boot 4):</strong> GraalVM (hoặc Liberica NIK) phiên bản <strong>25</strong>; Buildpacks cần JDK từ 25 trở lên vì dùng cùng phiên bản <code>native-image</code> với JDK biên dịch. Cài bằng SDKMAN: <code>sdk install java 25.r25-nik</code> (tuỳ nhà phân phối: xem <code>sdk list java</code>). Windows cần Visual Studio Build Tools + Windows SDK và "x64 Native Tools Command Prompt".'),
        code(J`
<!-- pom.xml: dùng spring-boot-starter-parent (đã khai báo profile "native" và "nativeTest") + thêm plugin -->
<plugin>
  <groupId>org.graalvm.buildtools</groupId>
  <artifactId>native-maven-plugin</artifactId>
</plugin>
`, { lang: 'xml' }),
        code(J`
# Cách 1: build image container chứa tệp thực thi native (cần Docker; dùng Buildpacks)
./mvnw -Pnative spring-boot:build-image
docker run --rm -p 8080:8080 docker.io/library/library-api:1.0.0

# Cách 2: build tệp thực thi trực tiếp trên máy (cần GraalVM 25)
./mvnw -Pnative native:compile
target/library-api                                       # chạy

# Chạy test dưới dạng native image (chậm: dùng trong CI định kỳ)
./mvnw -PnativeTest test
`, { lang: 'bash' }),
        ul([
          'Cách dễ nhất để bắt đầu một dự án mới: chọn dependency <strong>"GraalVM Native Support"</strong> ở start.spring.io.',
          'Image native của buildpacks dùng run image <code>paketobuildpacks/ubuntu-resolute-run-tiny</code> (nhỏ, không shell); nếu cần công cụ chẩn đoán dùng biến thể <code>…-run</code>.',
          '<strong>Thời gian build</strong> dài và <strong>tốn bộ nhớ</strong> (cần vài GB RAM; trên macOS cấp Docker ≥ 8 GB). Tài liệu khuyên chạy phần lớn test trên JVM và chạy native test ở CI định kỳ (ví dụ hằng đêm), không ở mỗi lần lưu.',
          '<strong>Không biên dịch chéo:</strong> muốn tệp cho Linux thì build trên Linux (CI Linux hoặc container buildpacks), không build trên Windows.',
        ]),

        h('5. Khai báo hints khi thiếu'),
        p('Khi native image chạy nhưng báo lỗi kiểu "class not found / no such method" do reflection, bạn thiếu hint. Cách khai báo:'),
        code(J`
public class LibraryRuntimeHints implements RuntimeHintsRegistrar {

    @Override
    public void registerHints(RuntimeHints hints, ClassLoader classLoader) {
        hints.resources().registerPattern("templates/email/*.html");                       // tài nguyên đọc động
        hints.reflection().registerType(LegacyPluginImpl.class, MemberCategory.INVOKE_PUBLIC_CONSTRUCTORS);
        hints.proxies().registerJdkProxy(PaymentGateway.class);                            // proxy động
        hints.serialization().registerType(CachedSession.class);                           // Java serialization
    }
}

@SpringBootApplication
@ImportRuntimeHints(LibraryRuntimeHints.class)
class LibraryApplication { … }

// Kiểu dùng cho (de)serialize JSON ở chỗ Spring không tự suy ra được (ví dụ qua RestClient)
@RegisterReflectionForBinding({IsbnInfoDto.class, ReviewRequest.class})
@Component
class IsbnLookup { … }
`),
        code(J`
// Kiểm thử hint ngay trên JVM, không cần native
@Test
void registersEmailTemplates() {
    var hints = new RuntimeHints();
    new LibraryRuntimeHints().registerHints(hints, getClass().getClassLoader());

    assertThat(RuntimeHintsPredicates.resource().forResource("templates/email/welcome.html")).accepts(hints);
}
`),
        h3('Tìm hint còn thiếu bằng tracing agent'),
        code(J`
# Chạy ứng dụng (đã có AOT) kèm tác tử theo dõi của GraalVM, thao tác mọi chức năng rồi dừng bằng Ctrl+C
java -Dspring.aot.enabled=true \
     -agentlib:native-image-agent=config-output-dir=/duong/dan/config/ \
     -jar target/library-api-1.0.0.jar
# Sao chép các file sinh ra vào src/main/resources/META-INF/native-image/<groupId>/<artifactId>-additional-hints/
`, { lang: 'bash' }),
        ul([
          'Spring đã sinh phần lớn hint; tracing agent dùng để <em>tìm phần còn thiếu</em> của thư viện hoặc code động của bạn. Đặt hint JSON thủ công trong thư mục có hậu tố <code>-additional-hints</code> để không đụng thư mục AOT tự sinh.',
          'Thư viện chưa hỗ trợ: kiểm tra <strong>kho GraalVM Reachability Metadata</strong> (metadata do cộng đồng đóng góp); plugin Native Build Tools có goal <code>add-reachability-metadata</code>.',
          'Hint và native test nên là phần của CI: lỗi hint thường chỉ lộ ra khi chạy trên đường dẫn code hiếm gặp.',
        ]),

        h('6. CRaC và AOT cache'),
        p('<strong>CRaC (Coordinated Restore at Checkpoint)</strong> là dự án OpenJDK dựa trên CRIU, cho phép <em>chụp trạng thái cả JVM</em> (kể cả bộ nhớ và độ "nóng" của JIT) ra đĩa rồi khôi phục rất nhanh, có thể trên máy khác có hệ điều hành và CPU tương tự. Khác native image, ứng dụng vẫn là JVM và có thể tiếp tục tối ưu bằng JIT sau khi khôi phục.'),
        ul([
          '<strong>Yêu cầu:</strong> JDK hỗ trợ CRaC (ví dụ bản của BellSoft Liberica hoặc Azul Zulu có CRaC), <strong>Linux</strong>, thư viện <code>org.crac:crac</code> trên classpath; cờ <code>-XX:CRaCCheckpointTo=PATH</code> và <code>-XX:CRaCRestoreFrom=PATH</code>.',
          '<strong>Checkpoint tự động lúc khởi động:</strong> <code>-Dspring.context.checkpoint=onRefresh</code> (sau khi singleton được khởi tạo, trước khi vòng đời bắt đầu). <strong>Theo yêu cầu:</strong> <code>jcmd &lt;app.jar&gt; JDK.checkpoint</code>. Spring gọi <code>stop</code> trước và <code>start</code> sau khi khôi phục.',
          '<strong>Cảnh báo:</strong> Boot chỉ quản lý socket/file/pool luồng ở phạm vi hạn chế; thư viện và code của bạn có thể cần xử lý vòng đời (<code>org.crac.Resource</code>). Các file checkpoint chứa <em>toàn bộ bộ nhớ JVM</em> (có thể gồm bí mật/cấu hình): xử lý như dữ liệu mật. <code>@Scheduled(fixedRate)</code> có thể "bù" các lần chạy bị lỡ sau khi khôi phục: ưu tiên <code>fixedDelay</code> hoặc <code>cron</code>.',
          '<code>-Dspring.context.exit=onRefresh</code> thoát ở cùng pha mà không cần CRaC: tiện để kiểm tra việc nối dịch vụ ngoài quá sớm và để chạy huấn luyện AOT cache (bài 64).',
        ]),
        h('7. Quyết định'),
        table(['Tình huống', 'Khuyến nghị'], [
          ['Dịch vụ chạy lâu, ít khi khởi động lại; khởi động vài giây chấp nhận được', '<strong>JVM thường</strong> (có thể + AOT cache). Giữ chẩn đoán đầy đủ (JFR, heap dump)'],
          ['Muốn khởi động nhanh hơn một chút, không đổi code, Java 25', '<strong>AOT cache</strong>: rẻ nhất'],
          ['Scale-to-zero, serverless/FaaS, hàng trăm dịch vụ nhỏ cần RAM tối thiểu, CLI khởi động tức thì', '<strong>Native image</strong>: chấp nhận build chậm và giới hạn'],
          ['Cần khởi động nhanh nhưng giữ JIT/JVM, hạ tầng Linux kiểm soát được', '<strong>CRaC</strong> (sau khi đánh giá độ chín muồi với stack của bạn)'],
          ['Ứng dụng dùng nhiều thư viện động (plugin, reflection nặng, AOP phức tạp)', 'Native image sẽ tốn công hints: cân nhắc kỹ'],
        ]),
        tip('Đừng chọn native image chỉ vì "nhanh hơn". Hãy bắt đầu bằng <strong>câu hỏi về nhu cầu</strong>: khởi động có thật sự là vấn đề (autoscaling, cold start, chi phí RAM)? Nếu không, JVM + virtual threads + AOT cache là đơn giản nhất, vận hành dễ nhất và công cụ chẩn đoán đầy đủ nhất.'),
      ],
      summary: [
        'Bốn lựa chọn: JVM thường, AOT cache (rẻ nhất, giữ JIT), CRaC (chụp trạng thái JVM), native image (nhanh nhất, nhiều ràng buộc).',
        'Spring AOT chạy lúc build: bean cố định, điều kiện/profile đánh giá lúc build, sinh mã và hints; closed-world; không biên dịch chéo; build chậm và tốn RAM.',
        'Build: <code>-Pnative spring-boot:build-image</code> hoặc <code>-Pnative native:compile</code> (GraalVM 25); <code>-PnativeTest test</code>; thử AOT trên JVM bằng <code>-Dspring.aot.enabled=true</code>.',
        'Thiếu hint: <code>RuntimeHintsRegistrar</code> + <code>@ImportRuntimeHints</code>, <code>@RegisterReflectionForBinding</code>, tracing agent, reachability metadata; kiểm thử hint bằng <code>RuntimeHintsPredicates</code>.',
        'CRaC: Linux + JDK hỗ trợ, <code>-Dspring.context.checkpoint=onRefresh</code>; checkpoint chứa bộ nhớ JVM. Hãy đo và chọn theo nhu cầu thực.',
      ],
      exercises: [
        { title: 'Chạy AOT trên JVM', desc: 'Build với <code>-Pnative</code> (để có AOT) và chạy <code>java -Dspring.aot.enabled=true -jar …</code>. So sánh thời gian khởi động với chạy không AOT, và quan sát thư mục <code>target/spring-aot</code> (mã nguồn sinh ra).', hint: 'Đọc một file <code>*__BeanDefinitions.java</code> để thấy cách <code>@Bean</code> được chuyển thành mã Java.' },
        { title: 'Native image đầu tiên', desc: 'Cài GraalVM 25 (SDKMAN) hoặc dùng Buildpacks, build native image cho một ứng dụng nhỏ (không JPA/Kafka trước). Đo thời gian build, kích thước tệp, thời gian khởi động và RSS (bộ nhớ).', hint: '<code>docker stats</code> hoặc <code>ps -o rss</code> để đo bộ nhớ.' },
        { title: 'Hint còn thiếu', desc: 'Thêm một lời gọi reflection hoặc đọc tài nguyên động mà Spring không biết (ví dụ <code>Class.forName(...)</code>). Chạy native để thấy lỗi, sửa bằng <code>RuntimeHintsRegistrar</code>, và viết test <code>RuntimeHintsPredicates</code>.', hint: 'Thử cả tracing agent để so sánh với việc tự viết hint.' },
        { title: 'Native hay không?', desc: 'Trên Library API đã có JPA, Kafka, Security: thử build native, ghi lại các vấn đề gặp phải (thời gian build, lỗi hint, thư viện không hỗ trợ), rồi lập bảng so sánh JVM / AOT cache / native: thời gian khởi động, RSS, kích thước image, thời gian build, thông lượng dưới tải (<code>hey</code>), khả năng chẩn đoán. Đề xuất cho ứng dụng này.', hint: 'Đo thông lượng sau khi làm nóng JVM; so sánh cả khi mới khởi động (cold) và sau 5 phút.' },
      ],
      quiz: [
        { q: 'Native image của Spring Boot phải được build trên máy như thế nào để chạy trên Linux?', options: ['Build trên Windows rồi chạy trên Linux', 'Build trên Linux (không hỗ trợ biên dịch chéo), thường qua CI Linux hoặc buildpacks', 'Không cần quan tâm', 'Chỉ cần JRE'], answer: 1, explain: 'Native image là tệp thực thi riêng cho hệ điều hành/kiến trúc; không biên dịch chéo.' },
        { q: 'Vì sao <code>@ConditionalOnProperty</code> khó hoạt động với native image?', options: ['Vì Java không hỗ trợ', 'Điều kiện được đánh giá lúc build (AOT) nên bean được tạo hay không đã cố định, không đổi được bằng thuộc tính lúc chạy', 'Vì thiếu Docker', 'Vì chậm'], answer: 1, explain: 'Closed-world: bean definitions cố định tại thời điểm build.' },
        { q: 'Nếu chỉ muốn khởi động nhanh hơn trên Java 25 mà không đổi code và giữ nguyên JIT, lựa chọn rẻ nhất là?', options: ['Native image', 'AOT cache của JVM (JEP 483)', 'Viết lại bằng Go', 'Tắt Spring'], answer: 1, explain: 'AOT cache chỉ thêm bước huấn luyện lúc build.' },
        { q: 'Rủi ro bảo mật cần nhớ của file checkpoint CRaC?', options: ['Không có', 'Chứa toàn bộ bộ nhớ JVM, có thể gồm bí mật/cấu hình: phải xử lý như dữ liệu mật', 'Làm chậm CPU', 'Chỉ chứa log'], answer: 1, explain: 'Checkpoint là ảnh chụp bộ nhớ tiến trình.' },
      ],
    },

    /* ───────────────────────── BÀI 69 ───────────────────────── */
    69: {
      time: '110 phút', level: 'Nâng cao',
      goals: [
        'Phân biệt các mô hình triển khai đám mây (IaaS, CaaS, PaaS, FaaS) và chọn cho ứng dụng Spring Boot',
        'Ánh xạ các thành phần của Library vào dịch vụ đám mây quản lý (DB, cache, tin nhắn, định danh, bí mật)',
        'Nắm các khái niệm nền tảng: IAM, mạng riêng, vùng/AZ, sao lưu và khôi phục, chi phí',
        'Hiểu hạ tầng dưới dạng mã (IaC) và nguyên tắc 12-factor; cấu hình Spring Boot cho đám mây',
        'Lập kế hoạch triển khai có cân nhắc bảo mật, độ tin cậy và chi phí',
      ],
      blocks: [
        h('1. Các mô hình triển khai'),
        table(['Mô hình', 'Bạn quản lý', 'Nhà cung cấp quản lý', 'Ví dụ loại dịch vụ', 'Hợp với'], [
          ['<strong>IaaS</strong> (máy ảo)', 'OS, runtime, ứng dụng, mạng, vá lỗi', 'Phần cứng, ảo hoá', 'EC2, Azure VM, Compute Engine', 'Kiểm soát tối đa; nhiều việc vận hành'],
          ['<strong>CaaS / Kubernetes quản lý</strong>', 'Container, manifest, một phần cụm', 'Control plane, (tuỳ chọn) node', 'EKS, AKS, GKE', 'Nhiều dịch vụ, đội đã có kỹ năng K8s (bài 67)'],
          ['<strong>PaaS chạy container</strong>', 'Image + cấu hình', 'Máy chủ, mở rộng, cân bằng tải, HTTPS', 'Cloud Run, Azure Container Apps, AWS App Runner/ECS Fargate', '<strong>Điểm khởi đầu tốt cho Spring Boot</strong>: ít vận hành, tự mở rộng'],
          ['<strong>PaaS theo mã/buildpack</strong>', 'Mã/jar', 'Gần như tất cả', 'Heroku, Cloud Foundry, Elastic Beanstalk, App Service', 'Ứng dụng đơn giản, đội nhỏ'],
          ['<strong>FaaS / serverless</strong>', 'Hàm', 'Mọi thứ khác, trả tiền theo lần gọi', 'AWS Lambda, Azure Functions, Cloud Functions', 'Tác vụ ngắn, sự kiện; cần khởi động nhanh (native/CRaC, bài 68)'],
        ]),
        ul([
          'Tài liệu Spring Boot nói: <strong>executable jar</strong> rất hợp với các nền tảng PaaS yêu cầu "mang container của bạn tới"; Heroku và Cloud Foundry dùng buildpacks. Lý tưởng là ứng dụng <em>đóng gói đủ mọi thứ</em> và nhận cấu hình từ môi trường.',
          '<strong>Chọn mức trừu tượng cao nhất đáp ứng được nhu cầu</strong>: càng lên cao càng ít việc vận hành (vá OS, mở rộng, HA), đổi lại ít kiểm soát hơn và đôi khi đắt hơn ở quy mô lớn.',
          '<strong>Chia sẻ trách nhiệm:</strong> nhà cung cấp lo hạ tầng vật lý và nền tảng; <em>bạn vẫn chịu trách nhiệm</em> về mã, cấu hình, dữ liệu, danh tính, quyền truy cập và mạng của ứng dụng.',
        ]),

        h('2. Library trên đám mây: dịch vụ quản lý'),
        p('Ở bài 65 bạn tự chạy PostgreSQL, Redis, Kafka, Keycloak trong Compose. Ở production, <strong>đừng tự vận hành hạ tầng trạng thái (stateful) nếu có thể dùng dịch vụ quản lý</strong>: sao lưu, vá lỗi, HA, mở rộng đã có sẵn.'),
        table(['Thành phần Library', 'Dịch vụ quản lý (loại)', 'Ví dụ (tên thay đổi theo nhà cung cấp)'], [
          ['Ứng dụng Library API (container)', 'PaaS chạy container hoặc Kubernetes quản lý', 'Cloud Run, Azure Container Apps, ECS/EKS, GKE, AKS'],
          ['PostgreSQL', 'Cơ sở dữ liệu quan hệ quản lý (sao lưu tự động, replica, HA)', 'Amazon RDS/Aurora, Cloud SQL, Azure Database for PostgreSQL'],
          ['Redis', 'Cache quản lý', 'ElastiCache, Memorystore, Azure Cache for Redis'],
          ['Kafka', 'Kafka quản lý hoặc dịch vụ tương thích', 'Amazon MSK, Confluent Cloud, Azure Event Hubs (giao diện Kafka)'],
          ['Keycloak / danh tính', 'Dịch vụ danh tính quản lý (hoặc Keycloak tự chạy trên container với DB quản lý)', 'Cognito, Entra ID, Auth0, Okta'],
          ['Bí mật (<code>DB_PASSWORD</code>…)', 'Kho bí mật quản lý, nạp vào ứng dụng lúc chạy', 'Secrets Manager, Secret Manager, Key Vault'],
          ['Log, metric, trace (bài 61–62)', 'Dịch vụ quan sát quản lý hoặc Grafana/Prometheus quản lý', 'CloudWatch, Cloud Monitoring/Logging, Azure Monitor, hoặc OpenTelemetry → dịch vụ SaaS'],
          ['Registry image', 'Registry của nhà cung cấp hoặc GHCR', 'ECR, Artifact Registry, ACR'],
          ['HTTPS, cân bằng tải, WAF, CDN', 'Bộ cân bằng tải và dịch vụ biên', 'ALB/CloudFront, Cloud Load Balancing/CDN, Front Door'],
        ]),
        warn('Mỗi dịch vụ quản lý có <strong>phiên bản, giới hạn kết nối, chính sách sao lưu, giá</strong> riêng và đôi khi khác biệt tinh vi với bản mã nguồn mở (ví dụ phiên bản PostgreSQL được hỗ trợ, extension khả dụng, giới hạn <code>max_connections</code> theo cỡ máy, bài 67). Đọc kỹ giới hạn trước khi thiết kế, và <strong>kiểm tra Flyway migration, extension (bài 45) trên đúng dịch vụ đó</strong>.'),

        h('3. Nền tảng quan trọng cần nắm'),
        h3('Danh tính và quyền (IAM)'),
        ul([
          '<strong>Quyền tối thiểu</strong> (bài 47, 66): mỗi ứng dụng/pipeline chỉ có quyền đủ làm việc của nó; tránh vai trò "admin" cho mọi thứ.',
          '<strong>Danh tính cho workload:</strong> ứng dụng chạy trên đám mây nhận <em>vai trò/danh tính được quản lý</em> (workload identity) để truy cập DB, kho bí mật, hàng đợi <em>mà không cần khoá truy cập dài hạn</em> trong cấu hình.',
          '<strong>CI/CD đăng nhập bằng OIDC</strong> (bài 66): token ngắn hạn thay cho khoá lưu trong secret.',
          '<strong>Người dùng là con người</strong>: SSO + MFA; bật nhật ký kiểm toán (audit log) cho mọi thao tác quản trị.',
        ]),
        h3('Mạng'),
        ul([
          '<strong>Mạng riêng ảo (VPC/VNet)</strong> với <strong>subnet công cộng</strong> (chỉ bộ cân bằng tải) và <strong>subnet riêng</strong> (ứng dụng, DB): DB <em>không bao giờ</em> có địa chỉ công cộng.',
          '<strong>Security group / firewall:</strong> mặc định từ chối; chỉ mở cổng từ nguồn cần thiết (ứng dụng → DB:5432).',
          '<strong>Kết nối riêng</strong> tới dịch vụ quản lý (private endpoint/service connection) thay vì đi qua Internet.',
          '<strong>HTTPS ở biên</strong>: chứng chỉ do nền tảng cấp/xoay vòng; ứng dụng đọc <code>X-Forwarded-*</code> (bài 49). Tài liệu Spring Boot nêu: header chuyển tiếp được bật tự động trên các nền tảng đám mây; nếu các instance không chỉ có thể truy cập từ mạng tin cậy, hãy đặt <code>server.request.header.forwarded.strategy</code> thành <code>none</code> để không tin header giả mạo.',
        ]),
        h3('Độ tin cậy và khôi phục'),
        table(['Khái niệm', 'Nghĩa', 'Áp dụng'], [
          ['<strong>Vùng (region) / Availability Zone (AZ)</strong>', 'Region là khu vực địa lý; AZ là trung tâm dữ liệu riêng trong region', 'Chạy ứng dụng và DB (replica) ở <strong>≥ 2 AZ</strong> để chịu được sự cố một trung tâm dữ liệu'],
          ['<strong>RPO</strong> (Recovery Point Objective)', 'Chấp nhận mất tối đa bao nhiêu dữ liệu (tính theo thời gian)', 'Quyết định tần suất sao lưu/độ trễ replica'],
          ['<strong>RTO</strong> (Recovery Time Objective)', 'Chấp nhận ngừng tối đa bao lâu', 'Quyết định kiến trúc HA và quy trình khôi phục'],
          ['<strong>Sao lưu</strong>', 'Bản sao dữ liệu để khôi phục', '<strong>Thử khôi phục định kỳ</strong>: sao lưu chưa từng khôi phục thử là chưa có sao lưu'],
          ['<strong>Sao lưu ngoài vùng</strong>', 'Bản sao ở region/tài khoản khác', 'Chống thảm hoạ, xoá nhầm, tài khoản bị chiếm'],
        ]),
        h3('Chi phí (FinOps)'),
        ul([
          '<strong>Đặt ngân sách và cảnh báo chi phí ngay từ ngày đầu</strong>: hoá đơn bất ngờ là rủi ro số một của người mới.',
          '<strong>Chi phí lớn thường đến từ</strong>: DB cỡ lớn chạy 24/7, NAT gateway/truyền dữ liệu ra ngoài, log/metric khối lượng lớn (bài 62), cụm K8s tối thiểu, bộ cân bằng tải, dịch vụ quên tắt.',
          '<strong>Tối ưu:</strong> chọn đúng cỡ (right-sizing) dựa trên metric thật (bài 61–62); tắt môi trường dev/staging ngoài giờ; scale-to-zero nếu nền tảng hỗ trợ (và khởi động đủ nhanh, bài 68); giảm khối lượng log/trace (lấy mẫu, bài 61); cam kết dài hạn/giá ưu đãi cho phần tải ổn định.',
          '<strong>Gắn nhãn (tag) tài nguyên</strong> theo dịch vụ/môi trường/đội để biết tiền đi đâu.',
        ]),

        h('4. Hạ tầng dưới dạng mã (IaC)'),
        p('Bấm chuột trên giao diện web để tạo hạ tầng thì không tái lập, không review, không lịch sử. <strong>Infrastructure as Code</strong> mô tả hạ tầng bằng file lưu trong Git (như manifest K8s ở bài 67) và công cụ áp dụng chúng:'),
        table(['Công cụ', 'Ghi chú'], [
          ['<strong>Terraform / OpenTofu</strong>', 'Đa đám mây, ngôn ngữ khai báo (HCL); trạng thái lưu ở backend chung'],
          ['<strong>Pulumi</strong>', 'Viết hạ tầng bằng ngôn ngữ lập trình thật (kể cả Java)'],
          ['<strong>CloudFormation / CDK</strong> (AWS), <strong>Bicep</strong> (Azure)', 'Công cụ riêng của từng nhà cung cấp, tích hợp sâu'],
          ['<strong>Kustomize / Helm</strong> (bài 67)', 'Cho phần <em>bên trong</em> cụm Kubernetes'],
        ]),
        ul([
          '<strong>Mọi thay đổi hạ tầng qua PR</strong>: review, lịch sử, rollback; chạy <code>plan</code> (xem trước thay đổi) ở CI trước khi <code>apply</code>.',
          '<strong>Tách môi trường</strong> (tài khoản/subscription/project riêng cho dev, staging, prod) để lỗi hoặc xâm phạm ở dev không chạm production.',
          '<strong>Trạng thái IaC chứa bí mật</strong> (mật khẩu DB sinh ra): lưu backend có mã hoá và kiểm soát truy cập chặt.',
        ]),

        h('5. Spring Boot và đám mây'),
        ul([
          '<strong>12-factor</strong> (bài 32, 37): cấu hình qua môi trường, log ra stdout, tiến trình không trạng thái, cổng do nền tảng cấp (<code>server.port=${PORT:8080}</code> cho các PaaS đặt biến <code>PORT</code>), tắt nhanh/khởi động nhanh, dev ≈ prod.',
          '<strong>Tự nhận biết nền tảng:</strong> Boot nhận biết Kubernetes qua <code>*_SERVICE_HOST</code>/<code>*_SERVICE_PORT</code>, và nhận biết AWS ECS, Cloud Foundry… qua biến môi trường đặc trưng; ghi đè bằng <code>spring.main.cloud-platform</code>.',
          '<strong>Kết nối dịch vụ quản lý:</strong> <code>spring.datasource.url</code> trỏ vào endpoint DB quản lý, <strong>bắt buộc TLS</strong> (<code>?sslmode=require</code>/<code>verify-full</code> với PostgreSQL), mật khẩu hoặc token IAM lấy từ kho bí mật.',
          '<strong>Bộ thư viện tích hợp đám mây</strong> (Spring Cloud AWS, Spring Cloud GCP, Azure Spring): tuỳ chọn, giúp dùng S3/SQS/Secret Manager… theo kiểu Spring; kiểm tra tương thích với Boot 4 trước khi dùng. Nhiều khi dùng SDK chính thức hoặc chuẩn mở (JDBC, Kafka, OpenTelemetry, OIDC) giúp bạn ít bị khoá hơn.',
          '<strong>Health và tắt êm</strong> (bài 37, 67): đám mây dùng health check của bộ cân bằng tải và <code>SIGTERM</code> khi thu nhỏ/cập nhật; giữ graceful shutdown.',
          '<strong>Chống khoá nhà cung cấp một cách thực tế</strong>: dùng chuẩn mở và container; chấp nhận khoá ở những dịch vụ quản lý mang lại giá trị lớn (DB quản lý); tránh "đa đám mây" chỉ để phòng xa, vì nó nhân đôi chi phí và độ phức tạp.',
        ]),
        code(J`
# application-prod.yml: ứng dụng nhận cấu hình từ môi trường nền tảng
server:
  port: §{PORT:8080}
spring:
  datasource:
    url: jdbc:postgresql://§{DB_HOST}:5432/library?sslmode=require        # TLS tới DB quản lý
    username: §{DB_USER}
    password: §{DB_PASSWORD}                                              # được nền tảng nạp từ kho bí mật
management:
  endpoints:
    web:
      exposure:
        include: health,info                                               # prometheus qua cổng/đường riêng nếu cần
`, { lang: 'yaml' }),

        h('6. Lập kế hoạch triển khai: danh sách kiểm tra'),
        ol([
          '<strong>Chọn mô hình</strong> (PaaS container? K8s quản lý?) theo kỹ năng đội, quy mô và chi phí; ghi lý do.',
          '<strong>Sơ đồ kiến trúc</strong> gồm: biên (DNS, CDN/WAF, LB), mạng (subnet công/riêng), ứng dụng (số bản sao, AZ), dữ liệu (DB, replica, sao lưu), bí mật, quan sát.',
          '<strong>Bảo mật:</strong> IAM tối thiểu, workload identity, DB trong subnet riêng, TLS ở mọi nơi, bí mật trong kho, quét image/phụ thuộc, nhật ký kiểm toán, WAF/giới hạn tốc độ ở biên.',
          '<strong>Độ tin cậy:</strong> ≥ 2 AZ, probe/graceful shutdown, mục tiêu RPO/RTO, sao lưu <em>đã thử khôi phục</em>, kế hoạch rollback (bài 66).',
          '<strong>Quan sát và vận hành:</strong> metric/trace/log, cảnh báo + runbook (bài 62–63), quy trình sự cố, ai trực.',
          '<strong>Chi phí:</strong> ước tính hàng tháng, ngân sách + cảnh báo, nhãn tài nguyên, kế hoạch tắt môi trường không dùng.',
          '<strong>Mã hoá hạ tầng (IaC)</strong> và pipeline CI/CD triển khai qua OIDC, có phê duyệt cho production.',
        ]),
        note('Các tên dịch vụ, giới hạn và giá trong bảng chỉ là <em>ví dụ chung</em> và thay đổi liên tục: khi thiết kế thật, hãy dựa vào tài liệu và bảng giá hiện hành của nhà cung cấp bạn chọn, và dựng thử trong môi trường nhỏ (kèm ngân sách giới hạn) trước khi cam kết.'),
      ],
      summary: [
        'IaaS → CaaS → PaaS → FaaS: càng cao càng ít vận hành; PaaS chạy container là điểm khởi đầu tốt cho Spring Boot; chia sẻ trách nhiệm vẫn giữ phần mã, cấu hình, dữ liệu, danh tính.',
        'Dùng dịch vụ quản lý cho hạ tầng có trạng thái (DB, cache, tin nhắn, bí mật); kiểm tra giới hạn/phiên bản của chúng.',
        'Nền tảng: IAM quyền tối thiểu + workload identity; mạng riêng, DB không công cộng, TLS; ≥ 2 AZ, RPO/RTO, sao lưu đã thử khôi phục; ngân sách và cảnh báo chi phí.',
        'IaC (Terraform/OpenTofu, Pulumi, CloudFormation/Bicep): mọi thay đổi hạ tầng qua PR; tách môi trường.',
        '12-factor và cấu hình Spring Boot cho đám mây (PORT, TLS tới DB, bí mật từ kho, forwarded headers); tránh đa đám mây không cần thiết.',
      ],
      exercises: [
        { title: 'Chọn mô hình triển khai', desc: 'Với Library API (2 instance, PostgreSQL, Redis, Kafka, Keycloak), so sánh ba phương án: PaaS container, Kubernetes quản lý, máy ảo + Compose. Lập bảng theo: công sức vận hành, chi phí ước tính, khả năng mở rộng, bảo mật, kỹ năng đội cần; chọn một và giải thích.', hint: 'Đừng bỏ qua chi phí vận hành bằng sức người, không chỉ hoá đơn đám mây.' },
        { title: 'Sơ đồ kiến trúc production', desc: 'Vẽ sơ đồ triển khai Library trên một nhà cung cấp bạn chọn: DNS, bộ cân bằng tải, subnet công/riêng, ứng dụng ở 2 AZ, DB quản lý có replica, Redis, kho bí mật, quan sát. Đánh dấu các luồng mạng và ranh giới tin cậy.', hint: 'Mỗi mũi tên là một luồng cần có luật tường lửa và (nếu có) TLS.' },
        { title: 'Kế hoạch sao lưu và khôi phục', desc: 'Đặt RPO và RTO hợp lý cho Library (nói rõ lý do). Từ đó chọn tần suất sao lưu, replica, quy trình khôi phục, và mô tả cách bạn <em>thử</em> khôi phục định kỳ. Thử thật trên PostgreSQL cục bộ: <code>pg_dump</code> rồi khôi phục vào DB trống và kiểm chứng dữ liệu.', hint: 'Dịch vụ quản lý thường có point-in-time recovery: đọc giới hạn của nó.' },
        { title: 'Ước tính chi phí', desc: 'Dùng công cụ tính giá của một nhà cung cấp ước tính chi phí hằng tháng cho kiến trúc ở bài tập 2 ở hai quy mô: dev/staging và production. Chỉ ra 3 khoản lớn nhất và 3 cách giảm.', hint: 'Đừng quên truyền dữ liệu ra ngoài, log và các thành phần mạng.' },
        { title: 'Rà soát bảo mật triển khai', desc: 'Với kiến trúc của bạn, lập danh sách kiểm tra bảo mật: IAM từng thành phần, ai/cái gì truy cập được DB, bí mật nằm đâu và nạp thế nào, TLS ở đâu, nhật ký kiểm toán, quét image. Đánh dấu các điểm rủi ro cao nhất và biện pháp.', hint: 'Dùng lại OWASP checklist (bài 50) và nguyên tắc quyền tối thiểu.' },
      ],
      quiz: [
        { q: 'Hạ tầng có trạng thái (DB, Redis…) ở production nên làm gì?', options: ['Luôn tự cài và vận hành trên máy ảo', 'Ưu tiên dịch vụ quản lý để có sẵn sao lưu, vá lỗi, HA, mở rộng; kiểm tra giới hạn và phiên bản của chúng', 'Chạy trong cùng container với ứng dụng', 'Không cần sao lưu'], answer: 1, explain: 'Vận hành dữ liệu là việc nặng và rủi ro; dịch vụ quản lý chuyển bớt gánh nặng đó.' },
        { q: 'Ý nghĩa của RPO?', options: ['Thời gian khôi phục tối đa chấp nhận được', 'Lượng dữ liệu tối đa chấp nhận mất (tính theo thời gian) khi sự cố', 'Số lần thử lại', 'Chi phí hàng tháng'], answer: 1, explain: 'RTO là thời gian ngừng chấp nhận được; RPO là điểm dữ liệu có thể mất tối đa.' },
        { q: 'Vì sao nên dùng danh tính workload/OIDC thay cho khoá truy cập dài hạn?', options: ['Chạy nhanh hơn', 'Không có bí mật dài hạn để lộ; token ngắn hạn và quyền tối thiểu theo từng workload', 'Rẻ hơn', 'Bắt buộc theo Spring'], answer: 1, explain: 'Giảm bề mặt tấn công và hậu quả khi lộ thông tin.' },
        { q: 'Tại sao sao lưu cần được "thử khôi phục" định kỳ?', options: ['Để tốn thêm chi phí', 'Sao lưu chưa từng khôi phục thử có thể hỏng/thiếu mà bạn chỉ biết khi đã quá muộn', 'Bắt buộc theo luật', 'Để kiểm tra mạng'], answer: 1, explain: 'Khả năng khôi phục mới là thứ có giá trị, không phải bản sao lưu tồn tại.' },
      ],
    },

    /* ─────────────────────── DỰ ÁN GIAI ĐOẠN 9 ─────────────────────── */
    p9: {
      time: '18–26 giờ', level: 'Tổng hợp',
      project: true,
      goals: [
        'Đóng gói Library API thành image tối ưu và an toàn; dựng cả hệ thống bằng Compose',
        'Xây pipeline CI/CD hoàn chỉnh: build, test, quét, đẩy image, triển khai staging có phê duyệt',
        'Triển khai lên Kubernetes cục bộ với probes, graceful shutdown, cấu hình/bí mật, HPA, rolling update không rớt request',
        'So sánh JVM / AOT cache / native image bằng số liệu và lập kế hoạch triển khai đám mây có cân nhắc',
      ],
      blocks: [
        h('1. Đề bài'),
        p('Đưa <strong>Library API</strong> (kèm isbn-service, notification-service) từ "chạy trên máy dev" thành hệ thống <strong>đóng gói, tự động triển khai và vận hành được</strong> trên Kubernetes, kèm bằng chứng đo lường cho các lựa chọn của bạn.'),

        h('2. Yêu cầu'),
        h3('A. Đóng gói (bài 64)'),
        ul([
          'Dockerfile đa tầng cho cả ba dịch vụ: layered jar, chỉ JRE ở image chạy, người dùng không phải root, <code>.dockerignore</code>, <code>ENTRYPOINT</code> dạng mảng.',
          'Một biến thể có <strong>AOT cache</strong> (Java 25) với bước huấn luyện dùng <code>-Dspring.context.exit=onRefresh</code> và cùng base image giữa hai giai đoạn.',
          'Một bản build bằng <strong>Buildpacks</strong> (<code>spring-boot:build-image</code>) để so sánh.',
          'Bảng so sánh Dockerfile / Buildpacks / AOT cache: kích thước image, thời gian build (lần đầu và lần chỉ đổi một dòng code), thời gian khởi động (trung bình 5 lần), người dùng chạy.',
          'Quét lỗ hổng (Trivy hoặc tương đương) cho mỗi image; không có CRITICAL chưa sửa (hoặc có giải thích); <strong>không có bí mật trong layer</strong> (kiểm tra bằng <code>docker history</code>).',
        ]),
        h3('B. Môi trường cục bộ (bài 65)'),
        ul([
          '<code>compose.yaml</code> dựng đủ: ứng dụng, PostgreSQL, Redis, Kafka, Keycloak (realm import), isbn-service, notification-service; healthcheck + <code>depends_on: service_healthy</code>; chỉ publish cổng cần thiết, bind <code>127.0.0.1</code> cho hạ tầng; phiên bản image được ghim; bí mật qua <code>.env</code> không commit.',
          '<code>compose.observability.yaml</code> (bài 62) gộp bằng <code>-f</code>; một lệnh dựng cả hệ thống, một lệnh huỷ.',
          'Hỗ trợ <code>spring-boot-docker-compose</code> cho chạy từ IDE (chỉ ở profile dev, bị loại khỏi image).',
        ]),
        h3('C. CI/CD (bài 66)'),
        ul([
          '<code>ci.yml</code>: Java 25 (Temurin) + cache Maven + <code>./mvnw -B verify</code> (gồm test Testcontainers, contract test), upload báo cáo, <code>permissions</code> tối thiểu, <code>concurrency</code>, <code>timeout-minutes</code>.',
          '<code>publish.yml</code>: build image → <strong>quét Trivy (thất bại với CRITICAL/HIGH có bản sửa)</strong> → đẩy lên GHCR với tag <strong>commit SHA</strong> và tag phiên bản khi có <code>v*</code>; chỉ <code>packages: write</code> khi cần.',
          'Mọi action bên thứ ba được <strong>ghim theo SHA</strong> (kèm comment tag); <code>dependabot.yml</code> cho <code>maven</code>, <code>github-actions</code>, <code>docker</code>; không nội suy <code>github.event.*</code> vào <code>run:</code>; không dùng <code>pull_request_target</code> với code fork.',
          '<code>deploy.yml</code>: triển khai tự động lên <strong>staging</strong> (cụm cục bộ/kind chạy trên runner, hoặc cụm thật nếu bạn có) và <strong>production có <code>environment</code> với người duyệt</strong>; sau triển khai chạy smoke test; image được triển khai là <em>chính image đã build và quét</em> (cùng digest).',
          'Branch protection cho <code>main</code>: yêu cầu check xanh + review.',
        ]),
        h3('D. Kubernetes (bài 67)'),
        ul([
          'Manifest cho cả ba dịch vụ bằng <strong>Kustomize</strong> (<code>base/</code> + overlay <code>dev/</code>, <code>prod/</code> khác số bản sao, tài nguyên, tag image, tên miền): Deployment, Service, ConfigMap, Ingress/Gateway, HPA, PodDisruptionBudget.',
          '<strong>Probes</strong>: readiness, liveness (không phụ thuộc hệ thống ngoài), startup; <code>preStop</code> sleep; <code>terminationGracePeriodSeconds</code> đủ cho <code>sleep + timeout-per-shutdown-phase</code>; <code>server.shutdown=graceful</code>.',
          '<strong>Cấu hình và bí mật</strong>: ConfigMap qua biến môi trường; Secret mount thành file và đọc bằng <code>configtree</code>; <em>không commit Secret thật</em> (dùng Sealed Secrets / External Secrets hoặc tạo Secret ngoài Git).',
          '<strong>An toàn Pod</strong>: <code>runAsNonRoot</code>, <code>readOnlyRootFilesystem</code> (+ <code>emptyDir</code> cho <code>/tmp</code>), bỏ capability, <code>allowPrivilegeEscalation: false</code>; requests/limits dựa trên đo (bài 61–62), <code>MaxRAMPercentage</code>.',
          '<strong>Rolling update không rớt request:</strong> chạy <code>hey</code> liên tục trong lúc đổi image, kết quả 0 lỗi; <code>kubectl rollout undo</code> quay về trong vài giây (có ghi lại thời gian).',
          '<strong>HPA</strong> hoạt động, và bạn tính được tổng số kết nối DB tối đa (Pod × pool) so với <code>max_connections</code>.',
          'Chứng minh bằng kịch bản lỗi: giết một Pod (dịch vụ vẫn phục vụ), sai tag (<code>ImagePullBackOff</code>), thiếu Secret, OOMKilled: mỗi lỗi có ghi chép chẩn đoán.',
        ]),
        h3('E. Native image và so sánh (bài 68)'),
        ul([
          'Thử build native image cho <strong>ít nhất một dịch vụ</strong> (nên chọn notification-service hoặc isbn-service nhỏ hơn; Library API đầy đủ là thử thách mở rộng). Ghi lại mọi vấn đề (hints, thư viện không hỗ trợ) và cách xử lý.',
          'Bảng so sánh <strong>JVM / AOT cache / native</strong> cho dịch vụ đó: thời gian build, kích thước image, thời gian khởi động, RSS sau khi khởi động và dưới tải, thông lượng và p95/p99 dưới tải (<code>hey</code>/<code>k6</code>, làm nóng), khả năng chẩn đoán (JFR có không?).',
          'Kết luận có số liệu: dịch vụ nào nên dùng cấu hình nào và vì sao.',
        ]),
        h3('F. Kế hoạch đám mây (bài 69)'),
        ul([
          '<code>CLOUD-PLAN.md</code>: mô hình triển khai đã chọn và lý do; sơ đồ kiến trúc production (biên, mạng, ứng dụng ở 2 AZ, dữ liệu, bí mật, quan sát); IAM và danh tính workload; TLS; RPO/RTO + kế hoạch sao lưu/khôi phục (đã thử khôi phục PostgreSQL cục bộ bằng <code>pg_dump</code>/restore); ước tính chi phí dev/staging/prod và các cách giảm; rủi ro lớn nhất và biện pháp.',
          'Tuỳ chọn: một phần hạ tầng mô tả bằng IaC (Terraform/OpenTofu hoặc Pulumi) có <code>plan</code> chạy được (không cần <code>apply</code>).',
        ]),
        h3('G. Tài liệu vận hành'),
        ul([
          '<code>DEPLOYMENT.md</code>: cách build, chạy cục bộ (Compose), triển khai lên cụm, rollback, cách đổi cấu hình/bí mật, kiểm tra sức khoẻ, các lệnh <code>kubectl</code> chẩn đoán thường dùng.',
          '<code>RELEASE.md</code>: quy trình phát hành (gắn tag, release notes, phê duyệt, theo dõi sau triển khai, tiêu chí rollback), liên kết dashboard và cảnh báo của bài 62.',
        ]),

        h('3. Cấu trúc đề xuất'),
        code(J`
library/
├── Dockerfile, Dockerfile.aot, .dockerignore
├── compose.yaml, compose.observability.yaml, .env.example
├── .github/
│   ├── workflows/  ci.yml  publish.yml  deploy.yml
│   └── dependabot.yml
├── k8s/
│   ├── base/       deployment.yaml service.yaml configmap.yaml hpa.yaml pdb.yaml ingress.yaml kustomization.yaml
│   └── overlays/   dev/  prod/  (kustomization.yaml + patch)
├── infra/          (tuỳ chọn) Terraform / OpenTofu / Pulumi
├── DEPLOYMENT.md, RELEASE.md, CLOUD-PLAN.md
└── benchmarks/     kịch bản hey/k6 + bảng kết quả (JVM / AOT / native)
`, { lang: 'text' }),

        h('4. Lộ trình thực hiện'),
        table(['Chặng', 'Việc cần làm', 'Thời gian gợi ý'], [
          ['1', 'Dockerfile (layered, non-root), AOT cache, Buildpacks; bảng so sánh; quét lỗ hổng', '4 giờ'],
          ['2', 'Compose đầy đủ + observability; <code>spring-boot-docker-compose</code>', '3 giờ'],
          ['3', 'CI (<code>ci.yml</code>), publish có quét Trivy, hardening workflow, Dependabot', '4 giờ'],
          ['4', 'Manifest Kubernetes (Kustomize), probes, graceful shutdown, Secret/ConfigMap, chạy trên kind', '5 giờ'],
          ['5', 'Rolling update 0 lỗi, rollback, HPA, kịch bản lỗi và ghi chép chẩn đoán; <code>deploy.yml</code> có phê duyệt', '4 giờ'],
          ['6', 'Native image thử nghiệm + bảng so sánh; <code>CLOUD-PLAN.md</code>; tài liệu vận hành', '4 giờ'],
        ]),

        h('5. Tiêu chí tự đánh giá'),
        ul([
          'Clone về máy sạch, <code>docker compose up -d</code> dựng được toàn bộ hệ thống; <code>docker compose down -v</code> dọn sạch.',
          'Chỉ đổi một dòng code: pipeline build lại và đẩy image trong vài phút, và log cho thấy chỉ layer <code>application</code> được đẩy mới.',
          'Image không chạy bằng root; <code>docker history</code> không lộ bí mật; Trivy không báo CRITICAL chưa xử lý.',
          'Workflow có <code>permissions</code> tối thiểu, action được ghim SHA, không có script injection, không dùng <code>pull_request_target</code> với code fork.',
          'Đổi image trong lúc <code>hey</code> chạy: <strong>0 request lỗi</strong>; <code>rollout undo</code> hoạt động; xoá một Pod không làm gián đoạn dịch vụ.',
          'Liveness không phụ thuộc DB; tắt DB thì Pod chuyển <code>NotReady</code> (nếu readiness có DB) hoặc vẫn Ready (nếu không) đúng như thiết kế đã ghi, và <strong>không</strong> bị khởi động lại hàng loạt.',
          'Bảng JVM/AOT/native có số liệu thật, có phân tích và kết luận; <code>CLOUD-PLAN.md</code> trả lời được "nếu AZ này sập thì sao?" và "tháng này tốn bao nhiêu?".',
          'Không có bí mật thật nào trong Git (kiểm tra <code>git log -p</code>) hay trong image.',
        ]),
        h3('Mở rộng'),
        ul([
          'GitOps: cài Argo CD hoặc Flux trên cụm cục bộ, để một kho cấu hình triển khai điều khiển cụm (bài 66).',
          'Triển khai canary/blue-green (Argo Rollouts hoặc hai Deployment + Service) kèm tự động rollback khi cảnh báo tỷ lệ lỗi bật (bài 62).',
          'Service mesh nhẹ hoặc mTLS giữa các dịch vụ; <code>NetworkPolicy</code> chỉ cho phép đường đi cần thiết.',
          'Cụm thật trên một nhà cung cấp (trong hạn mức miễn phí/ngân sách giới hạn) với OIDC từ GitHub Actions, rồi huỷ sạch sau khi xong.',
          'Dựng pipeline tự động đo thời gian khởi động và kích thước image, và cảnh báo khi hồi quy.',
        ]),
      ],
      summary: [
        'Library giờ có đường đi trọn vẹn: mã → test → image an toàn đã quét → triển khai có phê duyệt → chạy trên Kubernetes với probes, graceful shutdown, cấu hình tách rời và rollback nhanh.',
        'Các lựa chọn của bạn (Dockerfile hay Buildpacks, JVM hay AOT hay native, PaaS hay K8s) có số liệu và lý do ghi lại.',
        'Giai đoạn 10 chuyển sang tầm kiến trúc: layered/hexagonal/clean, DDD, Spring Modulith, microservices, event-driven, thiết kế hệ thống.',
      ],
      exercises: [],
      quiz: [],
    },

  });
})();
