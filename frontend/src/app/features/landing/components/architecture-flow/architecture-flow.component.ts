import { Component } from '@angular/core';

@Component({
  selector: 'app-architecture-flow',
  standalone: true,
  imports: [],
  templateUrl: './architecture-flow.component.html',
  styleUrls: ['./architecture-flow.component.scss'],
})
export class ArchitectureFlowComponent {
  readonly steps = [
    {
      label: '01',
      title: 'Petición autenticada',
      desc: 'El cliente envía credenciales mediante POST /auth/login.',
    },
    {
      label: '02',
      title: 'Validación y guards',
      desc: 'NestJS valida los DTO y aplica middlewares: Helmet, rate limit y CORS.',
    },
    {
      label: '03',
      title: 'Lógica de negocio',
      desc: 'El Service ejecuta reglas, soft deletes y validaciones de integridad.',
    },
    {
      label: '04',
      title: 'Persistencia transaccional',
      desc: 'TypeORM consulta PostgreSQL con repositorios y transacciones ACID.',
    },
    {
      label: '05',
      title: 'Token firmado',
      desc: 'Bcrypt valida la contraseña y JWT firma el token de sesión.',
    },
    {
      label: '06',
      title: 'Respuesta segura',
      desc: 'El cliente almacena el token y lo adjunta a cada request siguiente.',
    },
  ];
}
