import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArchitectureFlowComponent } from './components/architecture-flow/architecture-flow.component';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink, ArchitectureFlowComponent],
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.scss'],
})
export class LandingComponent {
  readonly year = new Date().getFullYear();

  readonly features = [
    {
      title: 'Visión 360° de tu operación',
      description:
        'Proyectos, clientes y tareas conectados en un solo lugar. Sin saltar entre planillas, mails ni herramientas dispersas.',
      icon: 'orbit',
    },
    {
      title: 'Plazos bajo control',
      description:
        'Definí fechas objetivo, visualizá el avance y detectá retrasos antes de que se vuelvan un problema.',
      icon: 'clock',
    },
    {
      title: 'Equipos organizados',
      description:
        'Roles configurables para que cada persona tenga el acceso justo. Administradores, líderes y colaboradores trabajando en sintonía.',
      icon: 'users',
    },
    {
      title: 'Información que perdura',
      description:
        'Historial completo de cada cambio. Nada se borra por error: todo queda trazado y recuperable.',
      icon: 'archive',
    },
    {
      title: 'Contactos centralizados',
      description:
        'Teléfonos y correos de cada cliente estructurados y siempre a mano. Comunicación sin búsquedas eternas.',
      icon: 'contact',
    },
    {
      title: 'Seguridad de empresa',
      description:
        'Autenticación robusta, contraseñas cifradas y políticas de acceso pensadas para entornos profesionales.',
      icon: 'shield',
    },
  ];

  readonly steps = [
    {
      number: '01',
      title: 'Sumá a tus clientes',
      description: 'Cargá la información esencial y los datos de contacto. Lista para usar en minutos.',
    },
    {
      number: '02',
      title: 'Lanzá proyectos con plazos claros',
      description: 'Asociá cada proyecto a un cliente, definí una fecha objetivo y medí el avance.',
    },
    {
      number: '03',
      title: 'Coordiná las tareas',
      description: 'Tu equipo siempre sabe qué sigue. Estados claros y todo trazable de punta a punta.',
    },
  ];
}
