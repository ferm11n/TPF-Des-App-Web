// ==================== AUTH MODELS ====================
export interface LoginRequest {
  nombre: string;
  clave: string;
}

export interface AuthResponse {
  access_token: string;
  user: User;
}

// ==================== USER MODELS ====================
export enum UserStatus {
  ACTIVE = 'ACTIVO',
  INACTIVE = 'BAJA',
}

export interface User {
  id: string;
  nombre: string;
  estado: UserStatus;
  createdAt?: Date;
  updatedAt?: Date;
  role: string;
}

// ==================== CLIENT MODELS ====================
export enum ClientStatus {
  ACTIVE = 'Activo',
  INACTIVE = 'Baja',
}

export enum ContactType {
  PHONE = 'phone',
  EMAIL = 'email',
}

export interface ClientContact {
  id: string;
  type: ContactType;
  value: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Client {
  id: string;
  name: string;
  status: ClientStatus;
  contacts: ClientContact[];
  projects?: Project[];
  createdAt: Date;
  updatedAt: Date;
}

// ==================== PROJECT MODELS ====================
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
  targetCompletionDate?: Date;
  client?: Client;
  tasks?: Task[];
  createdAt: Date;
  updatedAt: Date;
}

// ==================== TASK MODELS ====================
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
  createdAt: Date;
  updatedAt: Date;
}