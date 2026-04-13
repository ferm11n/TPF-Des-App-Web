import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { User } from '../src/modules/users/entities/user.entity';
import { Project } from '../src/modules/projects/entities/project.entity';
import { Client } from '../src/modules/clients/entities/client.entity';
import { Task } from '../src/modules/tasks/entities/task.entity';
import { ClientContact } from '../src/modules/clients/entities/client-contact.entity';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';

dotenv.config();

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  username: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'proyecto_gestestion',
  entities: [User, Project, Client, Task, ClientContact],
  synchronize: false,
  logging: false,
});

async function updatePassword(targetUsername: string, newPassword: string) {
  try {
    await dataSource.initialize();
    console.log('✅ Conectado a la BD');

    const userRepository = dataSource.getRepository(User);
    const user = await userRepository.findOne({ where: { username: targetUsername } });
    
    if (!user) {
      console.log(`❌ Usuario "${targetUsername}" no encontrado`);
      process.exit(1);
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await userRepository.save(user);
    
    console.log('✅ Contraseña actualizada correctamente');
    console.log(`📝 Usuario: ${targetUsername}`);
    console.log(`🔐 Contraseña: ${newPassword}`);

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await dataSource.destroy();
  }
}

// Obtener argumentos de línea de comandos
const username = process.argv[2] || 'test_baja';
const password = process.argv[3] || 'clave123';

updatePassword(username, password);