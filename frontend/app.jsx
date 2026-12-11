const { useCallback, useEffect, useRef, useState } = React;
const can = (me, permission) => me.permissions.includes(permission);
const fits = (me, role) => role.permissions.every(permission => can(me, permission));
const changedFields = (before, after) => Object.fromEntries(Object.entries(after)
  .filter(([key, value]) => (before[key] ?? null) !== value));
const noData = { data: [], meta: { page: 1, limit: 10, totalItems: 0, totalPages: 1 } };

function usePaged(path, params, setPage, report) {
  const [result, setResult] = useState(noData);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const query = new URLSearchParams(params).toString();
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      try {
        const { data } = await api.get(path + "?" + query, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const maxPage = Math.max(1, data.meta.totalPages);
        if (data.meta.page > maxPage) setPage(maxPage);
        else setResult(data);
      } catch (error) {
        if (!controller.signal.aborted) report(error);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [path, query, revision, setPage, report]);

  return { result, loading, reload: () => setRevision(value => value + 1) };
}

function useRoleOptions(enabled, revision, report) {
  const [roles, setRoles] = useState([]);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    async function load() {
      try {
        const data = await listAll("/roles", controller.signal);
        if (!controller.signal.aborted) setRoles(data);
      } catch (error) {
        if (!controller.signal.aborted) report(error);
      }
    }
    void load();
    return () => controller.abort();
  }, [enabled, revision, report]);
  return enabled ? roles : [];
}

function Field({ label, value, onChange, error, name, type = "text", autoComplete, required }) {
  const id = React.useId();
  return <label className="field" htmlFor={id}>
    {label}{required ? " *" : ""}
    <input id={id} name={name} type={type} value={value} onChange={event => onChange(event.target.value)}
      autoComplete={autoComplete} aria-required={required || undefined} aria-invalid={Boolean(error)}
      aria-describedby={error ? id + "-error" : undefined} />
    {error && <span className="field-error" id={id + "-error"}>{error}</span>}
  </label>;
}

function Badges({ values, permission = false }) {
  return values.length
    ? <div className="badges">{values.map(value => <span key={value} className={permission ? "badge code" : "badge"}>{value}</span>)}</div>
    : <span className="muted">Không có</span>;
}

function Pagination({ meta, limit, setLimit, setPage, loading }) {
  return <div className="pagination">
    <label>Số dòng
      <select value={limit} onChange={event => { setLimit(Number(event.target.value)); setPage(1); }}>
        {[5, 10, 20].map(value => <option key={value}>{value}</option>)}
      </select>
    </label>
    <span className="muted">{meta.totalItems} bản ghi</span>
    <div className="page-nav">
      <button type="button" disabled={loading || meta.page <= 1} onClick={() => setPage(meta.page - 1)}>Trước</button>
      <span>Trang {meta.page}/{Math.max(1, meta.totalPages)}</span>
      <button type="button" disabled={loading || meta.page >= meta.totalPages} onClick={() => setPage(meta.page + 1)}>Sau</button>
    </div>
  </div>;
}

function Dialog({ title, children, onClose, busy }) {
  const ref = useRef(null);
  const titleId = React.useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={event => {
    event.preventDefault();
    if (!busy) onClose();
  }}>
    <div className="dialog-heading">
      <h2 id={titleId}>{title}</h2>
      <button type="button" className="icon-button" aria-label="Đóng" disabled={busy} onClick={onClose}>×</button>
    </div>
    {children}
  </dialog>;
}

function FormActions({ busy, onClose, label = "Lưu", danger = false }) {
  return <div className="form-actions">
    <button type="button" disabled={busy} onClick={onClose}>Hủy</button>
    <button className={danger ? "danger-button" : "primary"} type="submit" disabled={busy}>
      {busy ? "Đang lưu…" : label}
    </button>
  </div>;
}

function useSubmit({ report, onSaved, onConflict }) {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  async function submit(event, callback) {
    event.preventDefault();
    if (busy) return;
    setErrors({});
    setBusy(true);
    try {
      await callback();
    } catch (error) {
      const fieldErrors = Object.fromEntries((error.details ?? [])
        .filter(item => item.field).map(item => [item.field, item.message]));
      const conflict = onConflict?.[error.code];
      if (conflict) fieldErrors[conflict] = error.message;
      if (Object.keys(fieldErrors).length) setErrors(fieldErrors);
      else {
        report(error);
        if (error.status === 404) onSaved();
      }
    } finally {
      setBusy(false);
    }
  }
  return { busy, errors, setErrors, submit };
}

function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!/^\S+@\S+\.\S+$/.test(email.trim()) || !password) {
      setError("Nhập email hợp lệ và mật khẩu.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onLogin(email.trim().toLowerCase(), password);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="login">
    <div className="login-header">
      <h1>Quản lý người dùng và phân quyền</h1>
    </div>
    <form onSubmit={submit} noValidate>
      <h2>Đăng nhập</h2>
      <Field name="email" label="Email" type="email" value={email} onChange={setEmail} autoComplete="username" required />
      <Field name="password" label="Mật khẩu" type="password" value={password} onChange={setPassword} autoComplete="current-password" required />
      {error && <p role="alert" className="field-error">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? "Đang đăng nhập…" : "Đăng nhập"}</button>
    </form>
  </main>;
}

function Profile({ me }) {
  return <section aria-labelledby="profile-heading">
    <h2 id="profile-heading">Hồ sơ của tôi</h2>
    <dl className="profile">
      <dt>Họ tên</dt><dd>{me.fullName}</dd>
      <dt>Email</dt><dd>{me.email}</dd>
      <dt>Số điện thoại</dt><dd>{me.phone || "Chưa cập nhật"}</dd>
      <dt>Vai trò</dt><dd><Badges values={me.roles.map(role => role.name)} /></dd>
      <dt>Quyền hiệu lực</dt><dd><Badges values={me.permissions} permission /></dd>
    </dl>
  </section>;
}

function App() {
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));
  const [tab, setTab] = useState(null);
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const notify = useCallback((type, message) => {
    clearTimeout(timer.current);
    setToast({ type, message });
    timer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  const reloadMe = useCallback(async () => {
    const { data } = await api.get("/me");
    setMe(data);
    return data;
  }, []);

  const report = useCallback(error => {
    if (error.status === 401) return;
    notify("error", error.message || "Không thể hoàn tất thao tác.");
    if (error.status === 403 && getToken()) {
      async function refresh() {
        try {
          await reloadMe();
        } catch (problem) {
          if (problem.status !== 401) notify("error", problem.message);
        }
      }
      void refresh();
    }
  }, [notify, reloadMe]);

  useEffect(() => {
    function onExpired() {
      setMe(null);
      setTab(null);
      notify("error", "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    }
    window.addEventListener(EXPIRED, onExpired);
    async function restore() {
      try {
        if (getToken()) await reloadMe();
      } catch (error) {
        if (error.status !== 401) notify("error", error.message);
      } finally {
        setLoading(false);
      }
    }
    void restore();
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener(EXPIRED, onExpired);
    };
  }, [notify, reloadMe]);

  async function login(email, password) {
    const { data } = await api.post("/auth/tokens", { grantType: "password", email, password });
    setToken(data.accessToken);
    try {
      await reloadMe();
      setTab(null);
      setToast(null);
    } catch (error) {
      setToken(null);
      throw error;
    }
  }

  function logout() {
    setToken(null);
    setMe(null);
    setTab(null);
    setToast(null);
  }

  const tabs = me ? [
    ...(can(me, "users:read") ? [["users", "Người dùng"]] : []),
    ...(can(me, "roles:read") ? [["roles", "Vai trò"]] : []),
    ["profile", "Hồ sơ của tôi"]
  ] : [];
  const activeTab = tabs.some(([id]) => id === tab) ? tab : tabs[0]?.[0];

  return <>
    {loading ? <main className="workspace" role="status">Đang tải phiên…</main>
      : !me ? <Login onLogin={login} /> : <>
        <header className="topbar">
          <div className="topbar-inner">
            <h1>Quản lý người dùng và phân quyền</h1>
            <div className="account">
              <div><strong>{me.fullName}</strong><span>{me.email}</span></div>
              <button type="button" onClick={logout}>Đăng xuất</button>
            </div>
          </div>
        </header>
        <main className="workspace">
          <div className="account-roles"><Badges values={me.roles.map(role => role.name)} /></div>
          <nav className="tabs" aria-label="Quản lý phân quyền">
            {tabs.map(([id, label]) => <button type="button" key={id} aria-current={activeTab === id ? "page" : undefined}
              className={activeTab === id ? "selected" : ""} onClick={() => setTab(id)}>{label}</button>)}
          </nav>
          {activeTab === "users" && <UsersPage me={me} report={report} notify={notify} reloadMe={reloadMe} />}
          {activeTab === "roles" && <RolesPage me={me} report={report} notify={notify} reloadMe={reloadMe} />}
          {activeTab === "profile" && <Profile me={me} />}
        </main>
      </>}
    {toast && <div className={"toast " + toast.type} role={toast.type === "error" ? "alert" : "status"}>{toast.message}</div>}
  </>;
}

function UserEditor({ user, me, roles, onClose, onSaved, notify, report }) {
  const isNew = !user;
  const [form, setForm] = useState({ email: user?.email ?? "", fullName: user?.fullName ?? "", phone: user?.phone ?? "", password: "" });
  const [selected, setSelected] = useState([]);
  const { busy, errors, setErrors, submit } = useSubmit({
    onSaved, report, onConflict: { EMAIL_ALREADY_EXISTS: "email" }
  });
  const canAssign = can(me, "roles:assign") && can(me, "roles:read");

  function save(event) {
    return submit(event, async () => {
      const values = { email: form.email.trim().toLowerCase(), fullName: form.fullName.trim(), phone: form.phone.trim() || null };
      const problems = {};
      if (!/^\S+@\S+\.\S+$/.test(values.email)) problems.email = "Email không đúng định dạng.";
      if (values.fullName.length < 2 || values.fullName.length > 100) problems.fullName = "Họ tên phải có từ 2 đến 100 ký tự.";
      if (values.phone && !/^\+[1-9]\d{7,14}$/.test(values.phone)) problems.phone = "Dùng định dạng E.164, ví dụ +84912345678.";
      if (isNew && (!/^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(form.password) ||
        new TextEncoder().encode(form.password).length > 72)) {
        problems.password = "Cần ít nhất 8 ký tự, gồm chữ hoa, số và ký tự đặc biệt. Tối đa 72 byte.";
      }
      if (Object.keys(problems).length) {
        setErrors(problems);
        return;
      }
      if (isNew) {
        await api.post("/users", { ...values, password: form.password, ...(selected.length ? { roleIds: selected } : {}) });
      } else {
        const changes = changedFields(user, values);
        if (Object.keys(changes).length) await api.patch("/users/" + user.id, changes);
      }
      notify("success", isNew ? "Đã thêm người dùng." : "Đã lưu thông tin người dùng.");
      onSaved();
    });
  }

  function field(name, label, options = {}) {
    return <Field name={name} label={label} value={form[name]} error={errors[name]}
      onChange={value => setForm(previous => ({ ...previous, [name]: value }))} {...options} />;
  }
  return <Dialog title={isNew ? "Thêm người dùng" : "Sửa người dùng"} busy={busy} onClose={onClose}>
    <form onSubmit={save} noValidate>
      {field("email", "Email", { required: true, type: "email", autoComplete: "off" })}
      {field("fullName", "Họ tên", { required: true })}
      {field("phone", "Số điện thoại", { type: "tel" })}
      {isNew && field("password", "Mật khẩu", { type: "password", required: true, autoComplete: "new-password" })}
      {isNew && canAssign && <fieldset>
        <legend>Vai trò</legend>
        {roles.map(role => {
          const allowed = fits(me, role);
          return <label className="check" key={role.id}>
            <input type="checkbox" checked={selected.includes(role.id)} disabled={!allowed || busy}
              onChange={event => setSelected(event.target.checked ? [...selected, role.id] : selected.filter(id => id !== role.id))} />
            {role.name}{!allowed && <small>Vượt quyền của bạn</small>}
          </label>;
        })}
        {errors.roleIds && <p className="field-error">{errors.roleIds}</p>}
      </fieldset>}
      <FormActions busy={busy} onClose={onClose} />
    </form>
  </Dialog>;
}

function AssignmentEditor({ user, me, roles, onClose, onSaved, notify, report, reloadMe }) {
  const initial = user.roles.map(role => role.id);
  const [selected, setSelected] = useState(initial);
  const { busy, submit } = useSubmit({ onSaved, report });

  function save(event) {
    return submit(event, async () => {
      const changes = [
        ...selected.filter(id => !initial.includes(id)).map(id => [id, "put", "gán"]),
        ...initial.filter(id => !selected.includes(id)).map(id => [id, "delete", "gỡ"])
      ];
      if (!changes.length) {
        onClose();
        return;
      }
      const settled = await Promise.allSettled(changes.map(([id, method]) => api[method]("/users/" + user.id + "/roles/" + id)));
      const failed = settled.flatMap((result, index) => {
        if (result.status !== "rejected") return [];
        const [id, , action] = changes[index];
        return [{ label: "Không thể " + action + " " + roles.find(role => role.id === id)?.name, error: result.reason }];
      });
      if (failed.length) {
        notify("error", failed.map(item => item.label + ". " + item.error.message).join(" "));
      } else {
        notify("success", "Đã cập nhật vai trò.");
      }
      onSaved();
      if (failed.some(item => item.error.status === 403) || user.id === me.id) await reloadMe();
    });
  }

  return <Dialog title={"Vai trò của " + user.fullName} busy={busy} onClose={onClose}>
    <form onSubmit={save}>
      <fieldset>
        <legend>Vai trò được gán</legend>
        {roles.map(role => {
          const allowed = fits(me, role);
          const selfRole = user.id === me.id && initial.includes(role.id);
          return <label className="check" key={role.id}>
            <input type="checkbox" checked={selected.includes(role.id)} disabled={!allowed || selfRole || busy}
              onChange={event => setSelected(event.target.checked ? [...selected, role.id] : selected.filter(id => id !== role.id))} />
            <span>{role.name} <small>({role.code}, {role.permissions.length} quyền)</small>
              {!allowed && <small className="check-note">Vượt quyền của bạn</small>}
              {selfRole && <small className="check-note">Bạn không thể tự gỡ vai trò đang có</small>}
            </span>
          </label>;
        })}
      </fieldset>
      <FormActions busy={busy} onClose={onClose} />
    </form>
  </Dialog>;
}

function Confirm({ title, message, label, onClose, onSaved, notify, report, action }) {
  const { busy, submit } = useSubmit({ onSaved, report });
  return <Dialog title={title} busy={busy} onClose={onClose}>
    <form onSubmit={event => submit(event, async () => {
      await action();
      notify("success", "Đã cập nhật danh sách.");
      onSaved();
    })}>
      <p>{message}</p>
      <FormActions busy={busy} onClose={onClose} label={label} danger={label === "Xóa"} />
    </form>
  </Dialog>;
}

function UsersPage({ me, report, notify, reloadMe }) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [roleId, setRoleId] = useState("");
  const [dialog, setDialog] = useState(null);
  const [roleRevision, setRoleRevision] = useState(0);
  const canReadRoles = can(me, "roles:read");
  const roles = useRoleOptions(canReadRoles, roleRevision, report);

  useEffect(() => {
    const timer = setTimeout(() => {
      const normalized = search.trim();
      setPage(1);
      setQuery(normalized.length >= 2 ? normalized : "");
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const filters = { page, limit, ...(query ? { q: query } : {}), ...(status ? { status } : {}),
    ...(roleId && canReadRoles ? { roleId } : {}) };
  const { result, loading, reload } = usePaged("/users", filters, setPage, report);
  const close = () => setDialog(null);
  const saved = () => {
    close();
    reload();
    setRoleRevision(value => value + 1);
  };
  const props = { me, roles, onClose: close, onSaved: saved, notify, report, reloadMe };
  const row = dialog?.user;

  return <section aria-labelledby="users-heading">
    <div className="section-heading">
      <h2 id="users-heading">Người dùng</h2>
      {can(me, "users:create") && <button className="primary" type="button" onClick={() => setDialog({ kind: "edit" })}>+ Thêm người dùng</button>}
    </div>
    <div className="filters">
      <label>Tìm kiếm
        <input type="search" value={search} placeholder="Họ tên hoặc email" onChange={event => setSearch(event.target.value)} />
      </label>
      <label>Trạng thái
        <select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}>
          <option value="">Tất cả</option><option value="active">Hoạt động</option><option value="locked">Đã khóa</option>
        </select>
      </label>
      {canReadRoles && <label>Vai trò
        <select value={roleId} onChange={event => { setRoleId(event.target.value); setPage(1); }}>
          <option value="">Tất cả</option>
          {roles.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}
        </select>
      </label>}
    </div>
    <div className="table-wrap" aria-busy={loading}>
      <table>
        <thead><tr><th scope="col">STT</th><th scope="col">Họ tên</th><th scope="col">Email</th><th scope="col">Vai trò</th><th scope="col">Trạng thái</th><th scope="col">Thao tác</th></tr></thead>
        <tbody>
          {!result.data.length && <tr><td colSpan="6">{loading ? "Đang tải…" : "Không có người dùng phù hợp."}</td></tr>}
          {result.data.map((user, index) => {
            const self = user.id === me.id;
            return <tr key={user.id}>
              <td className="ordinal">{(result.meta.page - 1) * result.meta.limit + index + 1}</td>
              <th scope="row">{user.fullName}{self && <small className="self"> (bạn)</small>}</th>
              <td>{user.email}</td>
              <td><Badges values={user.roles.map(role => role.name)} /></td>
              <td><span className={"badge " + user.status}>{user.status === "locked" ? "Đã khóa" : "Hoạt động"}</span></td>
              <td><div className="actions">
                {can(me, "users:update") && <button type="button" onClick={() => setDialog({ kind: "edit", user })}>Sửa</button>}
                {can(me, "roles:assign") && canReadRoles && <button type="button" onClick={() => setDialog({ kind: "assign", user })}>Vai trò</button>}
                {can(me, "users:update") && <button type="button" disabled={self} onClick={() => setDialog({ kind: "status", user })}>
                  {user.status === "locked" ? "Mở khóa" : "Khóa"}
                </button>}
                {can(me, "users:delete") && <button type="button" className="danger-link" disabled={self} onClick={() => setDialog({ kind: "delete", user })}>Xóa</button>}
                {!can(me, "users:update") && !can(me, "users:delete") && !(can(me, "roles:assign") && canReadRoles) && <span>—</span>}
              </div></td>
            </tr>;
          })}
        </tbody>
      </table>
    </div>
    <Pagination meta={result.meta} limit={limit} setLimit={setLimit} setPage={setPage} loading={loading} />
    {dialog?.kind === "edit" && <UserEditor user={row} {...props} />}
    {dialog?.kind === "assign" && <AssignmentEditor user={row} {...props} />}
    {dialog?.kind === "delete" && <Confirm title="Xóa người dùng" message={"Xóa tài khoản của " + row.fullName + "?"}
      label="Xóa" action={() => api.delete("/users/" + row.id)} {...props} />}
    {dialog?.kind === "status" && <Confirm title={row.status === "active" ? "Khóa tài khoản" : "Mở khóa tài khoản"}
      message={row.status === "active" ? "Tạm ngừng quyền truy cập của " + row.fullName + "?" : "Khôi phục quyền đăng nhập cho " + row.fullName + "?"}
      label={row.status === "active" ? "Khóa" : "Mở khóa"}
      action={() => api.patch("/users/" + row.id, { status: row.status === "active" ? "locked" : "active" })} {...props} />}
  </section>;
}

function RoleEditor({ role, me, catalog, onClose, onSaved, notify, report, reloadMe, reloadList }) {
  const isNew = !role;
  const [form, setForm] = useState({ code: role?.code ?? "", name: role?.name ?? "", description: role?.description ?? "" });
  const [permissions, setPermissions] = useState(role?.permissions ?? []);
  const { busy, errors, setErrors, submit } = useSubmit({
    onSaved, report, onConflict: { ROLE_CODE_EXISTS: "code" }
  });
  const groups = {};
  for (const permission of catalog) {
    (groups[permission.resource] ??= []).push(permission);
  }

  function save(event) {
    return submit(event, async () => {
      const code = form.code.trim();
      const values = { name: form.name.trim(), description: form.description.trim() || null };
      const problems = {};
      if (isNew && !/^[a-z][a-z0-9-]{2,49}$/.test(code)) problems.code = "Mã cần 3–50 ký tự và bắt đầu bằng chữ thường.";
      if (values.name.length < 2 || values.name.length > 100) problems.name = "Tên vai trò phải có từ 2 đến 100 ký tự.";
      if (Object.keys(problems).length) {
        setErrors(problems);
        return;
      }

      if (isNew) {
        await api.post("/roles", { code, ...values, permissions });
      } else {
        const url = "/roles/" + role.id;
        const changes = changedFields(role, values);
        if (Object.keys(changes).length) await api.patch(url, changes);
        const permissionsChanged = permissions.length !== role.permissions.length ||
          permissions.some(code => !role.permissions.includes(code));
        try {
          if (!role.isSystem && permissionsChanged) await api.put(url + "/permissions", { permissions });
          await reloadMe();
        } catch (error) {
          reloadList();
          throw error;
        }
      }
      notify("success", isNew ? "Đã thêm vai trò." : "Đã lưu vai trò.");
      onSaved();
    });
  }

  function field(name, label, required = false) {
    return <Field name={name} label={label} value={form[name]} error={errors[name]} required={required}
      onChange={value => setForm(previous => ({ ...previous, [name]: value }))} />;
  }

  return <Dialog title={isNew ? "Thêm vai trò" : "Sửa vai trò"} busy={busy} onClose={onClose}>
    <form onSubmit={save} noValidate>
      {isNew && field("code", "Mã vai trò", true)}
      {field("name", "Tên vai trò", true)}
      {field("description", "Mô tả")}
      {Object.entries(groups).map(([resource, items]) => <fieldset key={resource}>
        <legend>{({ users: "Người dùng", roles: "Vai trò", permissions: "Danh mục quyền" })[resource] || resource}</legend>
        {items.map(permission => {
          const allowed = can(me, permission.code);
          return <label key={permission.code} className="check">
            <input type="checkbox" checked={permissions.includes(permission.code)} disabled={role?.isSystem || !allowed || busy}
              onChange={event => setPermissions(event.target.checked
                ? [...permissions, permission.code] : permissions.filter(code => code !== permission.code))} />
            <span>{permission.description} <small>({permission.code})</small>
              {!allowed && <small className="check-note">Vượt quyền của bạn</small>}
            </span>
          </label>;
        })}
      </fieldset>)}
      {errors.permissions && <p className="field-error">{errors.permissions}</p>}
      <FormActions busy={busy} onClose={onClose} />
    </form>
  </Dialog>;
}

function RolesPage({ me, report, notify, reloadMe }) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [dialog, setDialog] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const mayReadCatalog = can(me, "permissions:read");
  const { result, loading, reload } = usePaged("/roles", { page, limit }, setPage, report);

  useEffect(() => {
    if (!mayReadCatalog) return;
    const controller = new AbortController();
    async function load() {
      try {
        const { data } = await api.get("/permissions", { signal: controller.signal });
        if (!controller.signal.aborted) setCatalog(data.data);
      } catch (error) {
        if (!controller.signal.aborted) report(error);
      }
    }
    void load();
    return () => controller.abort();
  }, [mayReadCatalog, report]);

  const close = () => setDialog(null);
  const props = { me, onClose: close, onSaved: () => { close(); reload(); }, notify, report, reloadMe };

  return <section aria-labelledby="roles-heading">
    <div className="section-heading">
      <h2 id="roles-heading">Vai trò</h2>
      {can(me, "roles:create") && <button type="button" className="primary" onClick={() => setDialog({ kind: "edit" })}>+ Thêm vai trò</button>}
    </div>
    <div className="table-wrap" aria-busy={loading}>
      <table>
        <thead><tr><th scope="col">Mã</th><th scope="col">Tên</th><th scope="col">Quyền</th><th scope="col">Người dùng</th><th scope="col">Loại</th><th scope="col">Thao tác</th></tr></thead>
        <tbody>
          {!result.data.length && <tr><td colSpan="6">{loading ? "Đang tải…" : "Không có vai trò."}</td></tr>}
          {result.data.map(role => <tr key={role.id}>
            <td className="code">{role.code}</td>
            <th scope="row">{role.name}{role.description && <small className="table-description">{role.description}</small>}</th>
            <td><Badges values={role.permissions} permission /></td>
            <td className="ordinal">{role.userCount}</td>
            <td><span className={"badge " + (role.isSystem ? "system" : "")}>{role.isSystem ? "Hệ thống" : "Tùy chỉnh"}</span></td>
            <td><div className="actions">
              {can(me, "roles:update") && <button type="button" onClick={() => setDialog({ kind: "edit", role })}>Sửa</button>}
              {can(me, "roles:delete") && !role.isSystem && <button type="button" className="danger-link" onClick={() => setDialog({ kind: "delete", role })}>Xóa</button>}
              {!can(me, "roles:update") && !(can(me, "roles:delete") && !role.isSystem) && <span>—</span>}
            </div></td>
          </tr>)}
        </tbody>
      </table>
    </div>
    <Pagination meta={result.meta} limit={limit} setLimit={setLimit} setPage={setPage} loading={loading} />
    {dialog?.kind === "edit" && <RoleEditor role={dialog.role} catalog={mayReadCatalog ? catalog : []}
      reloadList={reload} {...props} />}
    {dialog?.kind === "delete" && <Confirm title="Xóa vai trò" message={"Xóa vai trò " + dialog.role.name + "?"} label="Xóa"
      action={() => api.delete("/roles/" + dialog.role.id)} {...props} />}
  </section>;
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
