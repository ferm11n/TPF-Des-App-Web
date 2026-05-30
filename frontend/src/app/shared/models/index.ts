// ==================== AUTH ====================
export interface LoginRequest {
  username: string;
  password: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface AuthUser {
  id: string;
  username: string;
  status: UserStatus;
  role: UserRole;
  avatarUrl?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  bio?: string | null;
}

export interface UpdateProfileRequest {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  bio?: string | null;
}

export interface AuthResponse {
  access_token: string;
  user: AuthUser;
}

export interface JwtPayload {
  sub: string;
  username: string;
  role: UserRole;
  iat: number;
  exp: number;
}

// ==================== USER ====================
export enum UserStatus {
  ACTIVE = 'Activo',
  INACTIVE = 'Baja',
}

export enum UserRole {
  ADMIN = 'admin',
  MANAGER = 'manager',
  USER = 'user',
}

export interface User {
  id: string;
  username: string;
  status: UserStatus;
  role: UserRole;
  avatarUrl?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  bio?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateUserRequest {
  username: string;
  password: string;
  role?: UserRole;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  bio?: string;
}

export interface UpdateUserRequest {
  username?: string;
  password?: string;
  role?: UserRole;
  status?: UserStatus;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  bio?: string | null;
}

// ==================== CLIENT ====================
export enum ClientStatus {
  ACTIVE = 'Activo',
  INACTIVE = 'Baja',
}

export enum ContactType {
  PHONE = 'phone',
  EMAIL = 'email',
}

export interface ClientContact {
  id?: string;
  type: ContactType;
  value: string;
}

export interface Client {
  id: string;
  name: string;
  status: ClientStatus;
  contacts: ClientContact[];
  projects?: Project[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateClientRequest {
  name: string;
  contacts?: ClientContact[];
}

export interface UpdateClientRequest {
  name?: string;
  status?: ClientStatus;
  contacts?: ClientContact[];
}

// ==================== PROJECT ====================
export enum ProjectStatus {
  ACTIVE = 'Activo',
  COMPLETED = 'Finalizado',
  INACTIVE = 'Baja',
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  status: ProjectStatus;
  targetCompletionDate?: string;
  client?: Client | null;
  tasks?: Task[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateProjectRequest {
  name: string;
  description?: string;
  targetCompletionDate?: string;
  clientId?: string;
}

export interface UpdateProjectRequest {
  name?: string;
  description?: string;
  status?: ProjectStatus;
  targetCompletionDate?: string;
  clientId?: string;
}

// ==================== TASK ====================
export enum TaskStatus {
  PENDING = 'Pendiente',
  COMPLETED = 'Finalizado',
  INACTIVE = 'Baja',
}

export interface Task {
  id: string;
  description: string;
  status: TaskStatus;
  project?: Project;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateTaskRequest {
  description: string;
  projectId: string;
}

export interface UpdateTaskRequest {
  description?: string;
  status?: TaskStatus;
}

// ==================== UTILS ====================
export interface TimeMetrics {
  daysRemaining: number | null;
  isDelayed: boolean;
  isUrgent: boolean;
}

export type RoleAllowed = UserRole | UserRole[];

// ==================== AUDIT ====================
export type AuditEntityType =
  | 'User'
  | 'Client'
  | 'Project'
  | 'Task'
  | 'ClientContact'
  | 'Milestone';

export type AuditAction =
  | 'created'
  | 'updated'
  | 'deleted'
  | 'restored'
  | 'login_blocked';

export interface AuditChanges {
  [field: string]: { from: unknown; to: unknown };
}

export interface AuditLog {
  id: string;
  entityType: AuditEntityType;
  entityId: string;
  action: AuditAction;
  changes?: AuditChanges | null;
  userId: string | null;
  username: string | null;
  createdAt: string;
}

// ==================== MILESTONE ====================
export enum MilestoneStatus {
  ACTIVE = 'Activa',
  COMPLETED = 'Cumplida',
  INACTIVE = 'Baja',
}

export interface Milestone {
  id: string;
  name: string;
  description?: string | null;
  targetDate?: string | null;
  status: MilestoneStatus;
  projectId: string;
  tasks?: Task[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateMilestoneRequest {
  name: string;
  description?: string;
  targetDate?: string;
}

export interface UpdateMilestoneRequest {
  name?: string;
  description?: string | null;
  targetDate?: string | null;
  status?: MilestoneStatus;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}
