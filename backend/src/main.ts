import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import compression from 'compression';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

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

  //Habilitar CORS
  app.enableCors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:4200',
    credentials: true,
  });

  //Validación global de DTOs
  app.useGlobalPipes(new ValidationPipe({ 
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true 
  }));

  //Configurar Swagger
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

  const port = process.env.APP_PORT || 3000;
  await app.listen(port, () => {
    console.log(`Server andando en http://localhost:${port}`);
    console.log(`API Docs dispoible en http://localhost:${port}/api/docs`);
  });
}

bootstrap();
