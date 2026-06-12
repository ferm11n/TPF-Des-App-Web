import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import compression from 'compression';
import { join } from 'path';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Detrás de un proxy/load-balancer (Render, Fly, Heroku) confiar en X-Forwarded-*
  // para que express-rate-limit cuente por IP real del cliente.
  app.set('trust proxy', 1);

  if ((process.env.STORAGE_DRIVER ?? 'r2').toLowerCase() === 'local') {
    app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/uploads/' });
  }

  //Seguridad basica en los headers
  app.use(
    helmet({
      crossOriginResourcePolicy: false,
    }),
  );

  //limite de rate (anti fuerza bruta o spam)
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 100,
      message: "Muchas solicitudes, intenta mas tarde"
    }),
  );

  //Compresion para mejorar performance
  app.use(compression());

  // Habilitar CORS — soporta múltiples orígenes separados por coma
  // (ej. CORS_ORIGIN=http://localhost:4200,https://atlas-frontend-als.pages.dev)
  const corsOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:4200')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  //Validación global de DTOs
  app.useGlobalPipes(new ValidationPipe({ 
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true 
  }));

  //Configurar Swagger SOLO si no estamos en producción
  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Sistema de Gestión de Proyectos')
      .setDescription(
        'API REST para la gestión de proyectos, clientes y tareas',
      )
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  // Render/Fly/Heroku inyectan PORT; en local cae a APP_PORT o 3000.
  const port = process.env.PORT || process.env.APP_PORT || 3000;
  await app.listen(port, () => {
    console.log(`Server andando en http://localhost:${port}`);
    console.log(`API Docs dispoible en http://localhost:${port}/api/docs`);
  });
}

bootstrap();
