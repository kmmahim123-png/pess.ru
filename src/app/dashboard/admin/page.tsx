"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  GraduationCap,
  Layers,
  Loader2,
  MessageSquareText,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useToast } from "@/components/providers/app-providers";

export default function AdminControlCenterPage() {
  const { toast } = useToast();

  const [tab, setTab] = useState<
    "users" | "batches" | "rooms" | "courses" | "students"
  >("users");
  const [loading, setLoading] = useState(true);
  const [currentAdminId, setCurrentAdminId] = useState("");

  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [batches, setBatches] = useState<Array<Record<string, unknown>>>([]);
  const [rooms, setRooms] = useState<Array<Record<string, unknown>>>([]);
  const [courses, setCourses] = useState<Array<Record<string, unknown>>>([]);
  const [students, setStudents] = useState<Array<Record<string, unknown>>>([]);
  const [smsStatus, setSmsStatus] = useState<{
    mode?: string;
    balance?: string;
    provider?: string;
  } | null>(null);

  // Create User Form
  const [uPhone, setUPhone] = useState("");
  const [uName, setUName] = useState("");
  const [uRole, setURole] = useState<"TEACHER" | "CR" | "STUDENT" | "ADMIN">("TEACHER");
  const [uDesig, setUDesig] = useState("Assistant Professor");
  const [uIsExternal, setUIsExternal] = useState(false);
  const [uHomeDept, setUHomeDept] = useState("");
  const [uRollNumber, setURollNumber] = useState("");
  const [uBatchId, setUBatchId] = useState("");
  const [uPassword, setUPassword] = useState("Password123!");

  // Co-Teacher assignment state per course
  const [coTeacherDraft, setCoTeacherDraft] = useState<
    Record<string, { teacherId: string; partLabel: string }>
  >({});

  // Inline Edit User / Change Batch CR Phone State
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserName, setEditUserName] = useState("");
  const [editUserPhone, setEditUserPhone] = useState("");
  const [editUserBatchId, setEditUserBatchId] = useState("");
  const [savingUserEdit, setSavingUserEdit] = useState(false);

  // Create Batch Form
  const [bName, setBName] = useState("");
  const [bSession, setBSession] = useState("");
  const [bYearSem, setBYearSem] = useState("");

  // Create Room Form
  const [rNumber, setRNumber] = useState("");
  const [rBuilding, setRBuilding] = useState("Academic Building (PESS)");
  const [rCap, setRCap] = useState("60");
  const [rProj, setRProj] = useState(true);
  const [rLab, setRLab] = useState(false);

  // Create Course Form
  const [cCode, setCCode] = useState("");
  const [cTitle, setCTitle] = useState("");
  const [cCredits, setCCredits] = useState("4");
  const [cBatchId, setCBatchId] = useState("");
  const [cTeacherId, setCTeacherId] = useState("");

  // Create Student Form
  const [stBatchId, setStBatchId] = useState("");
  const [stRoll, setStRoll] = useState("");
  const [stName, setStName] = useState("");

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, bRes, rRes, cRes, stRes, smsRes, meRes] = await Promise.all([
        fetch("/api/admin/users"),
        fetch("/api/batches"),
        fetch("/api/rooms"),
        fetch("/api/courses"),
        fetch("/api/students"),
        fetch("/api/sms"),
        fetch("/api/auth/me"),
      ]);
      const [uJson, bJson, rJson, cJson, stJson, smsJson, meJson] = await Promise.all([
        uRes.json(),
        bRes.json(),
        rRes.json(),
        cRes.json(),
        stRes.json(),
        smsRes.json(),
        meRes.json(),
      ]);

      if (meJson.ok && meJson.user) {
        setCurrentAdminId(meJson.user.id);
      }

      if (uJson.ok) {
        setUsers(uJson.users || []);
        const firstTeacher = (uJson.users || []).find(
          (x: { role: string }) => x.role === "TEACHER"
        );
        if (firstTeacher) setCTeacherId((p) => p || firstTeacher.id);
      }
      if (bJson.ok) {
        setBatches(bJson.batches || []);
        if (bJson.batches?.[0]) {
          setUBatchId((p) => p || bJson.batches[0].id);
          setCBatchId((p) => p || bJson.batches[0].id);
          setStBatchId((p) => p || bJson.batches[0].id);
        }
      }
      if (rJson.ok) setRooms(rJson.rooms || []);
      if (cJson.ok) setCourses(cJson.courses || []);
      if (stJson.ok) setStudents(stJson.students || []);
      if (smsJson) setSmsStatus(smsJson);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phone: uPhone,
        name: uName,
        role: uRole,
        designation: uDesig,
        isExternal: uRole === "TEACHER" ? uIsExternal : false,
        homeDepartment: uRole === "TEACHER" && uIsExternal ? uHomeDept : null,
        rollNumber: uRole === "STUDENT" ? uRollNumber : null,
        batchId: uRole === "CR" || uRole === "STUDENT" ? uBatchId : null,
        password: uPassword,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      toast({ title: "Error", description: data.error, variant: "error" });
      return;
    }
    toast({ title: "Account Created & Whitelisted!", variant: "success" });
    setUPhone("");
    setUName("");
    setUIsExternal(false);
    setUHomeDept("");
    setURollNumber("");
    loadAdminData();
  }

  async function addCoTeacher(courseId: string) {
    const draft = coTeacherDraft[courseId];
    if (!draft?.teacherId) {
      toast({ title: "Select a teacher first", variant: "error" });
      return;
    }
    const res = await fetch("/api/courses/teachers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        courseId,
        teacherId: draft.teacherId,
        partLabel: draft.partLabel || null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      toast({
        title: "Could Not Add Co-Teacher",
        description: data.error || "Check selection",
        variant: "error",
      });
      return;
    }
    toast({ title: "Co-Teacher Assigned!", variant: "success" });
    setCoTeacherDraft((prev) => ({ ...prev, [courseId]: { teacherId: "", partLabel: "" } }));
    loadAdminData();
  }

  async function removeCoTeacher(linkId: string) {
    const res = await fetch(`/api/courses/teachers?linkId=${encodeURIComponent(linkId)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast({ title: "Co-Teacher Removed", variant: "success" });
      loadAdminData();
    }
  }

  async function toggleVerifyUser(id: string, current: boolean) {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isVerified: !current }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      toast({
        title: "Action Failed",
        description: data.error || "Could not update user status",
        variant: "error",
      });
      return;
    }
    toast({
      title: !current ? "Account Approved" : "Account Suspended",
      variant: "success",
    });
    loadAdminData();
  }

  async function saveUserEdit(userId: string, role: string) {
    setSavingUserEdit(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: userId,
          name: editUserName.trim(),
          phone: editUserPhone.trim(),
          batchId: role === "CR" ? editUserBatchId || null : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        toast({
          title: "Update Failed",
          description: data.error || "Could not update user details",
          variant: "error",
        });
        return;
      }
      toast({
        title: "Account Updated!",
        description:
          role === "CR"
            ? "Batch CR name & phone updated across all class Call/WhatsApp buttons."
            : "User profile updated.",
        variant: "success",
      });
      setEditingUserId(null);
      loadAdminData();
    } finally {
      setSavingUserEdit(false);
    }
  }

  async function deleteUser(id: string, name: string) {
    if (
      !window.confirm(
        `Permanently delete user "${name}" and all their associated records? This cannot be undone.`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/users?id=${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      toast({
        title: "Delete Failed",
        description: data.error || "Could not delete user",
        variant: "error",
      });
      return;
    }
    toast({ title: "User Deleted", variant: "success" });
    loadAdminData();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Department Chairman / Admin Control Center
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage faculty &amp; CR accounts, batches, rooms, courses, student
            rosters, and BulkSMSBD status
          </p>
        </div>

        {smsStatus && (
          <div className="rounded-xl border bg-card px-4 py-2 text-xs flex items-center gap-2.5">
            <MessageSquareText className="h-4 w-4 text-cyan-700" />
            <div>
              <p className="font-bold">
                SMS Gateway: {(smsStatus.provider || "bulksmsbd").toUpperCase()}{" "}
                ({smsStatus.mode?.toUpperCase()})
              </p>
              <p className="text-muted-foreground">
                Balance: {String(smsStatus.balance || "Ready")}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "users", label: `Teachers & CRs (${users.length})`, icon: Users },
          { key: "batches", label: `Batches (${batches.length})`, icon: Layers },
          { key: "rooms", label: `Rooms & Labs (${rooms.length})`, icon: Building2 },
          { key: "courses", label: `Courses (${courses.length})`, icon: ShieldCheck },
          {
            key: "students",
            label: `Students (${students.length})`,
            icon: GraduationCap,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Button
              key={item.key}
              size="sm"
              variant={tab === item.key ? "default" : "outline"}
              onClick={() => setTab(item.key as typeof tab)}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Button>
          );
        })}
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : (
        <>
          {/* USERS MANAGEMENT */}
          {tab === "users" && (
            <div className="space-y-5">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">
                    Pre-Approve / Create Teacher or Batch CR Account
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={createUser}
                    className="grid grid-cols-1 sm:grid-cols-3 gap-3"
                  >
                    <Input
                      placeholder="BD Phone (017XXXXXXXX)"
                      value={uPhone}
                      onChange={(e) => setUPhone(e.target.value)}
                      required
                    />
                    <Input
                      placeholder="Full Name"
                      value={uName}
                      onChange={(e) => setUName(e.target.value)}
                      required
                    />
                    <select
                      value={uRole}
                      onChange={(e) =>
                        setURole(
                          e.target.value as "TEACHER" | "CR" | "STUDENT" | "ADMIN"
                        )
                      }
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                    >
                      <option value="TEACHER">TEACHER (Internal / Guest Faculty)</option>
                      <option value="CR">CR (Class Representative)</option>
                      <option value="STUDENT">STUDENT (Batch Portal)</option>
                      <option value="ADMIN">ADMIN (Chairman / Office)</option>
                    </select>
                    <Input
                      placeholder={
                        uRole === "STUDENT"
                          ? "Optional Note"
                          : "Designation (e.g. Professor)"
                      }
                      value={uDesig}
                      onChange={(e) => setUDesig(e.target.value)}
                    />
                    {uRole === "TEACHER" && (
                      <div className="flex items-center gap-2 rounded-lg border border-input px-3 h-10 text-xs">
                        <input
                          id="admin-external-teacher"
                          type="checkbox"
                          checked={uIsExternal}
                          onChange={(e) => setUIsExternal(e.target.checked)}
                        />
                        <label
                          htmlFor="admin-external-teacher"
                          className="cursor-pointer font-semibold"
                        >
                          Guest / External Dept. Teacher
                        </label>
                      </div>
                    )}
                    {uRole === "TEACHER" && uIsExternal && (
                      <Input
                        placeholder="Home Dept (e.g. Psychology, Statistics)"
                        value={uHomeDept}
                        onChange={(e) => setUHomeDept(e.target.value)}
                      />
                    )}
                    {(uRole === "CR" || uRole === "STUDENT") && (
                      <select
                        value={uBatchId}
                        onChange={(e) => setUBatchId(e.target.value)}
                        className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                      >
                        {batches.map((b) => (
                          <option key={String(b.id)} value={String(b.id)}>
                            {String(b.name)}
                          </option>
                        ))}
                      </select>
                    )}
                    {uRole === "STUDENT" && (
                      <Input
                        placeholder="Student Roll (e.g. 2410876105)"
                        value={uRollNumber}
                        onChange={(e) => setURollNumber(e.target.value)}
                      />
                    )}
                    <Input
                      placeholder="Initial Password"
                      value={uPassword}
                      onChange={(e) => setUPassword(e.target.value)}
                      required
                    />
                    <Button type="submit">
                      <Plus className="h-4 w-4" /> Create Account
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                        <th className="py-2 px-2">Name</th>
                        <th className="py-2 px-2">Phone</th>
                        <th className="py-2 px-2">Role</th>
                        <th className="py-2 px-2">Designation / Batch</th>
                        <th className="py-2 px-2 text-center">Status</th>
                        <th className="py-2 px-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {users.map((u) => {
                        const usr = u as {
                          id: string;
                          name: string;
                          phone: string;
                          role: string;
                          designation: string | null;
                          isExternal?: boolean;
                          homeDepartment?: string | null;
                          batchId: string | null;
                          isVerified: boolean;
                          batch?: { name: string } | null;
                        };
                        const isEditing = editingUserId === usr.id;
                        return (
                          <tr key={usr.id}>
                            <td className="py-2.5 px-2 font-bold">
                              {isEditing ? (
                                <Input
                                  value={editUserName}
                                  onChange={(e) => setEditUserName(e.target.value)}
                                  className="h-8 text-xs min-w-[150px]"
                                />
                              ) : (
                                usr.name
                              )}
                            </td>
                            <td className="py-2.5 px-2 font-mono text-xs">
                              {isEditing ? (
                                <Input
                                  value={editUserPhone}
                                  onChange={(e) => setEditUserPhone(e.target.value)}
                                  placeholder="017XXXXXXXX"
                                  className="h-8 text-xs font-mono min-w-[125px]"
                                />
                              ) : (
                                usr.phone
                              )}
                            </td>
                            <td className="py-2.5 px-2">
                              <div className="flex flex-wrap gap-1">
                                <Badge
                                  variant={
                                    usr.role === "ADMIN"
                                      ? "warning"
                                      : usr.role === "CR"
                                      ? "info"
                                      : "secondary"
                                  }
                                >
                                  {usr.role}
                                </Badge>
                                {usr.isExternal && (
                                  <Badge variant="outline" className="text-[10px]">
                                    Guest · {usr.homeDepartment || "External"}
                                  </Badge>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-xs text-muted-foreground">
                              {isEditing && usr.role === "CR" ? (
                                <select
                                  value={editUserBatchId}
                                  onChange={(e) => setEditUserBatchId(e.target.value)}
                                  className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                                >
                                  {batches.map((b) => (
                                    <option key={String(b.id)} value={String(b.id)}>
                                      {String(b.name)}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <>
                                  {usr.designation || "-"}
                                  {usr.batch ? ` • ${usr.batch.name}` : ""}
                                </>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              {usr.isVerified ? (
                                <Badge variant="success">Verified</Badge>
                              ) : (
                                <Badge variant="destructive">Suspended</Badge>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-right space-x-1.5 whitespace-nowrap">
                              {isEditing ? (
                                <>
                                  <Button
                                    size="sm"
                                    className="h-7 text-xs bg-[#0D4785] text-white"
                                    disabled={savingUserEdit}
                                    onClick={() => saveUserEdit(usr.id, usr.role)}
                                  >
                                    <Save className="h-3.5 w-3.5" />
                                    Save
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2"
                                    onClick={() => setEditingUserId(null)}
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </Button>
                                </>
                              ) : usr.id === currentAdminId ? (
                                <Badge variant="outline" className="text-[11px]">
                                  You (Active Admin)
                                </Badge>
                              ) : (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs"
                                    onClick={() => {
                                      setEditingUserId(usr.id);
                                      setEditUserName(usr.name);
                                      setEditUserPhone(usr.phone);
                                      setEditUserBatchId(usr.batchId || "");
                                    }}
                                    title="Edit Name / Change CR Phone"
                                  >
                                    <Pencil className="h-3 w-3" />
                                    {usr.role === "CR" ? "Change CR / Phone" : "Edit"}
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-xs"
                                    onClick={() =>
                                      toggleVerifyUser(usr.id, usr.isVerified)
                                    }
                                  >
                                    {usr.isVerified ? (
                                      <XCircle className="h-3.5 w-3.5 text-amber-600" />
                                    ) : (
                                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                    )}
                                    {usr.isVerified ? "Suspend" : "Approve"}
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-muted-foreground hover:text-destructive"
                                    onClick={() => deleteUser(usr.id, usr.name)}
                                    title="Delete user"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          )}

          {/* BATCHES MANAGEMENT */}
          {tab === "batches" && (
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Add Academic Batch / Session</CardTitle>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const res = await fetch("/api/batches", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          name: bName,
                          session: bSession,
                          yearSemester: bYearSem,
                        }),
                      });
                      const data = await res.json().catch(() => ({}));
                      if (!res.ok || !data.ok) {
                        toast({
                          title: "Could Not Create Batch",
                          description: data.error || "Check batch inputs",
                          variant: "error",
                        });
                        return;
                      }
                      toast({ title: "Batch Created!", variant: "success" });
                      setBName("");
                      setBSession("");
                      setBYearSem("");
                      loadAdminData();
                    }}
                    className="grid sm:grid-cols-4 gap-3"
                  >
                    <Input
                      placeholder='Name e.g. "2nd Year (Session 2023-24)"'
                      value={bName}
                      onChange={(e) => setBName(e.target.value)}
                      required
                    />
                    <Input
                      placeholder='Session e.g. "2023-24"'
                      value={bSession}
                      onChange={(e) => setBSession(e.target.value)}
                      required
                    />
                    <Input
                      placeholder='Year/Program e.g. "2nd Year B.Sc. (Hons)"'
                      value={bYearSem}
                      onChange={(e) => setBYearSem(e.target.value)}
                      required
                    />
                    <Button type="submit">
                      <Plus className="h-4 w-4" /> Add Batch
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <div className="grid sm:grid-cols-3 gap-4">
                {batches.map((b) => {
                  const bt = b as {
                    id: string;
                    name: string;
                    session: string;
                    yearSemester: string;
                    _count?: { students: number; courses: number };
                  };
                  return (
                    <Card key={bt.id}>
                      <CardContent className="p-4 space-y-2">
                        <div className="flex justify-between items-start">
                          <h3 className="font-bold">{bt.name}</h3>
                          <button
                            type="button"
                            onClick={async () => {
                              if (
                                !window.confirm(
                                  `Delete batch "${bt.name}"? This will also delete its courses, students, and routine slots.`
                                )
                              ) {
                                return;
                              }
                              const res = await fetch(`/api/batches?id=${bt.id}`, {
                                method: "DELETE",
                              });
                              if (!res.ok) {
                                const data = await res.json().catch(() => ({}));
                                toast({
                                  title: "Delete Failed",
                                  description: data.error || "Could not delete batch",
                                  variant: "error",
                                });
                                return;
                              }
                              toast({ title: "Batch Deleted", variant: "success" });
                              loadAdminData();
                            }}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Session {bt.session} • {bt.yearSemester}
                        </p>
                        <div className="flex gap-2 pt-1">
                          <Badge variant="secondary">
                            {bt._count?.students ?? 0} Students
                          </Badge>
                          <Badge variant="info">
                            {bt._count?.courses ?? 0} Courses
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {/* ROOMS MANAGEMENT */}
          {tab === "rooms" && (
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Add Classroom or Laboratory</CardTitle>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const res = await fetch("/api/rooms", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          roomNumber: rNumber,
                          building: rBuilding,
                          capacity: Number(rCap),
                          hasProjector: rProj,
                          isLab: rLab,
                        }),
                      });
                      const data = await res.json().catch(() => ({}));
                      if (!res.ok || !data.ok) {
                        toast({
                          title: "Could Not Add Room",
                          description: data.error || "Check room details",
                          variant: "error",
                        });
                        return;
                      }
                      toast({ title: "Room Added!", variant: "success" });
                      setRNumber("");
                      loadAdminData();
                    }}
                    className="grid sm:grid-cols-5 gap-3 items-center"
                  >
                    <Input
                      placeholder="Room 305 / Lab 3"
                      value={rNumber}
                      onChange={(e) => setRNumber(e.target.value)}
                      required
                    />
                    <Input
                      placeholder="Building"
                      value={rBuilding}
                      onChange={(e) => setRBuilding(e.target.value)}
                      required
                    />
                    <Input
                      type="number"
                      placeholder="Capacity"
                      value={rCap}
                      onChange={(e) => setRCap(e.target.value)}
                      required
                    />
                    <div className="flex gap-3 text-xs font-semibold">
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={rProj}
                          onChange={(e) => setRProj(e.target.checked)}
                        />
                        Projector
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={rLab}
                          onChange={(e) => setRLab(e.target.checked)}
                        />
                        Lab
                      </label>
                    </div>
                    <Button type="submit">
                      <Plus className="h-4 w-4" /> Add Room
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <div className="grid sm:grid-cols-3 gap-4">
                {rooms.map((r) => {
                  const rm = r as {
                    id: string;
                    roomNumber: string;
                    building: string;
                    capacity: number;
                    hasProjector: boolean;
                    isLab: boolean;
                  };
                  return (
                    <Card key={rm.id}>
                      <CardContent className="p-4 space-y-2">
                        <div className="flex justify-between">
                          <h3 className="font-bold">{rm.roomNumber}</h3>
                          <button
                            type="button"
                            onClick={async () => {
                              if (
                                !window.confirm(
                                  `Delete room "${rm.roomNumber}"? Routine slots using this room will also be removed.`
                                )
                              ) {
                                return;
                              }
                              const res = await fetch(`/api/rooms?id=${rm.id}`, {
                                method: "DELETE",
                              });
                              if (!res.ok) {
                                const data = await res.json().catch(() => ({}));
                                toast({
                                  title: "Delete Failed",
                                  description: data.error || "Could not delete room",
                                  variant: "error",
                                });
                                return;
                              }
                              toast({ title: "Room Deleted", variant: "success" });
                              loadAdminData();
                            }}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {rm.building}
                        </p>
                        <div className="flex gap-1.5">
                          <Badge variant="secondary">Cap: {rm.capacity}</Badge>
                          {rm.hasProjector && (
                            <Badge variant="info">Projector</Badge>
                          )}
                          {rm.isLab && <Badge variant="warning">Lab</Badge>}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {/* COURSES MANAGEMENT */}
          {tab === "courses" && (
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Assign New Course</CardTitle>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const res = await fetch("/api/courses", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          code: cCode,
                          title: cTitle,
                          credits: Number(cCredits),
                          batchId: cBatchId,
                          teacherId: cTeacherId,
                        }),
                      });
                      const data = await res.json().catch(() => ({}));
                      if (!res.ok || !data.ok) {
                        toast({
                          title: "Could Not Create Course",
                          description: data.error || "Check course details",
                          variant: "error",
                        });
                        return;
                      }
                      toast({ title: "Course Created!", variant: "success" });
                      setCCode("");
                      setCTitle("");
                      setCCredits("4");
                      loadAdminData();
                    }}
                    className="grid sm:grid-cols-7 gap-3"
                  >
                    <Input
                      placeholder="PESS-3105"
                      value={cCode}
                      onChange={(e) => setCCode(e.target.value)}
                      required
                    />
                    <Input
                      placeholder="Course Title"
                      value={cTitle}
                      onChange={(e) => setCTitle(e.target.value)}
                      className="sm:col-span-2"
                      required
                    />
                    <Input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="12"
                      placeholder="Credits"
                      title="Course Credits"
                      value={cCredits}
                      onChange={(e) => setCCredits(e.target.value)}
                      required
                    />
                    <select
                      value={cBatchId}
                      onChange={(e) => setCBatchId(e.target.value)}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                    >
                      {batches.map((b) => (
                        <option key={String(b.id)} value={String(b.id)}>
                          {String(b.name)}
                        </option>
                      ))}
                    </select>
                    <select
                      value={cTeacherId}
                      onChange={(e) => setCTeacherId(e.target.value)}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                    >
                      {users
                        .filter((u) => u.role === "TEACHER" || u.role === "ADMIN")
                        .map((u) => (
                          <option key={String(u.id)} value={String(u.id)}>
                            {String(u.name)}
                          </option>
                        ))}
                    </select>
                    <Button type="submit">
                      <Plus className="h-4 w-4" /> Create
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <div className="grid sm:grid-cols-2 gap-4">
                {courses.map((c) => {
                  const crs = c as {
                    id: string;
                    code: string;
                    title: string;
                    credits: number;
                    batch: { name: string };
                    teacher: { id?: string; name: string };
                    coTeachers?: Array<{
                      id: string;
                      partLabel?: string | null;
                      teacher: {
                        id: string;
                        name: string;
                        isExternal?: boolean;
                        homeDepartment?: string | null;
                      };
                    }>;
                  };
                  const draft = coTeacherDraft[crs.id] || {
                    teacherId: "",
                    partLabel: "",
                  };
                  const teacherOptions = users.filter(
                    (u) =>
                      (u.role === "TEACHER" || u.role === "ADMIN") &&
                      String(u.id) !== crs.teacher.id &&
                      !(crs.coTeachers || []).some(
                        (ct) => ct.teacher.id === String(u.id)
                      )
                  );
                  return (
                    <Card key={crs.id}>
                      <CardContent className="p-4 space-y-3">
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <Badge>{crs.code}</Badge>
                            <h3 className="font-bold mt-1">{crs.title}</h3>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {crs.batch.name} • Lead: {crs.teacher.name}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              if (
                                !window.confirm(
                                  `Delete course "${crs.code} — ${crs.title}"? Its attendance, assessments, slides, and routine slots will be removed.`
                                )
                              ) {
                                return;
                              }
                              const res = await fetch(`/api/courses?id=${crs.id}`, {
                                method: "DELETE",
                              });
                              if (!res.ok) {
                                const data = await res.json().catch(() => ({}));
                                toast({
                                  title: "Delete Failed",
                                  description: data.error || "Could not delete course",
                                  variant: "error",
                                });
                                return;
                              }
                              toast({ title: "Course Deleted", variant: "success" });
                              loadAdminData();
                            }}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Co-Teachers (Multi-Teacher Course Support) */}
                        <div className="pt-2 border-t space-y-2">
                          <p className="text-[11px] font-semibold text-muted-foreground">
                            Co-Teachers (2nd / Guest Teacher):
                          </p>
                          {crs.coTeachers && crs.coTeachers.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {crs.coTeachers.map((ct) => (
                                <span
                                  key={ct.id}
                                  className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold"
                                >
                                  {ct.teacher.name}
                                  {ct.partLabel ? ` (${ct.partLabel})` : ""}
                                  {ct.teacher.isExternal ? " · Guest" : ""}
                                  <button
                                    type="button"
                                    onClick={() => removeCoTeacher(ct.id)}
                                    className="text-muted-foreground hover:text-destructive ml-0.5"
                                    title="Remove co-teacher"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="flex flex-wrap gap-1.5">
                            <select
                              value={draft.teacherId}
                              onChange={(e) =>
                                setCoTeacherDraft((prev) => ({
                                  ...prev,
                                  [crs.id]: { ...draft, teacherId: e.target.value },
                                }))
                              }
                              className="flex h-8 flex-1 min-w-[130px] rounded-md border border-input bg-background px-2 text-xs"
                            >
                              <option value="">+ Assign 2nd Teacher...</option>
                              {teacherOptions.map((u) => (
                                <option key={String(u.id)} value={String(u.id)}>
                                  {String(u.name)}
                                  {(u as { isExternal?: boolean }).isExternal
                                    ? " (Guest)"
                                    : ""}
                                </option>
                              ))}
                            </select>
                            <Input
                              placeholder="Part B / Lab"
                              value={draft.partLabel}
                              onChange={(e) =>
                                setCoTeacherDraft((prev) => ({
                                  ...prev,
                                  [crs.id]: { ...draft, partLabel: e.target.value },
                                }))
                              }
                              className="h-8 w-24 text-xs"
                            />
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs"
                              onClick={() => addCoTeacher(crs.id)}
                            >
                              Add
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {/* STUDENTS ROSTER */}
          {tab === "students" && (
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Add Student to Batch Roster</CardTitle>
                  <CardDescription>
                    Students added here appear automatically in Fast Digital
                    Attendance &amp; Incourse Marks sheets.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const res = await fetch("/api/students", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          batchId: stBatchId,
                          rollNumber: stRoll,
                          name: stName,
                        }),
                      });
                      const data = await res.json();
                      if (!res.ok) {
                        toast({
                          title: "Error",
                          description: data.error,
                          variant: "error",
                        });
                        return;
                      }
                      toast({ title: "Student Added!", variant: "success" });
                      setStRoll("");
                      setStName("");
                      loadAdminData();
                    }}
                    className="grid sm:grid-cols-4 gap-3"
                  >
                    <select
                      value={stBatchId}
                      onChange={(e) => setStBatchId(e.target.value)}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                    >
                      {batches.map((b) => (
                        <option key={String(b.id)} value={String(b.id)}>
                          {String(b.name)}
                        </option>
                      ))}
                    </select>
                    <Input
                      placeholder="Roll Number (e.g. 2210876121)"
                      value={stRoll}
                      onChange={(e) => setStRoll(e.target.value)}
                      required
                    />
                    <Input
                      placeholder="Student Full Name"
                      value={stName}
                      onChange={(e) => setStName(e.target.value)}
                      required
                    />
                    <Button type="submit">
                      <Plus className="h-4 w-4" /> Add Student
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4 max-h-96 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                        <th className="py-2 px-2">Roll Number</th>
                        <th className="py-2 px-2">Student Name</th>
                        <th className="py-2 px-2">Batch</th>
                        <th className="py-2 px-2 text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {students.map((s) => {
                        const st = s as {
                          id: string;
                          rollNumber: string;
                          name: string;
                          batch: { name: string };
                        };
                        return (
                          <tr key={st.id}>
                            <td className="py-2 px-2 font-mono font-semibold">
                              {st.rollNumber}
                            </td>
                            <td className="py-2 px-2">{st.name}</td>
                            <td className="py-2 px-2 text-xs text-muted-foreground">
                              {st.batch.name}
                            </td>
                            <td className="py-2 px-2 text-right">
                              <button
                                type="button"
                                onClick={async () => {
                                  if (
                                    !window.confirm(
                                      `Remove student "${st.name}" (Roll ${st.rollNumber})? Their attendance & assessment records will be deleted.`
                                    )
                                  ) {
                                    return;
                                  }
                                  const res = await fetch(`/api/students?id=${st.id}`, {
                                    method: "DELETE",
                                  });
                                  if (!res.ok) {
                                    const data = await res.json().catch(() => ({}));
                                    toast({
                                      title: "Delete Failed",
                                      description: data.error || "Could not remove student",
                                      variant: "error",
                                    });
                                    return;
                                  }
                                  toast({ title: "Student Removed", variant: "success" });
                                  loadAdminData();
                                }}
                                className="text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}
