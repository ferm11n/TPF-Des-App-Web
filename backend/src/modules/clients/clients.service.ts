import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Client, ClientStatus } from './entities/client.entity';
import { ClientContact } from './entities/client-contact.entity';
import { CreateClientDto, UpdateClientDto } from './dto/client.dto';
import { Project } from '../projects/entities/project.entity';

@Injectable()
export class ClientsService {
  constructor(
    @InjectRepository(Client)
    private clientsRepository: Repository<Client>,
    @InjectRepository(ClientContact)
    private contactsRepository: Repository<ClientContact>,
    @InjectRepository(Project)
    private projectsRepository: Repository<Project>,
  ) {}

  async create(createClientDto: CreateClientDto): Promise<Client> {
    const client = this.clientsRepository.create({
      name: createClientDto.name,
      status: ClientStatus.ACTIVE,
    });

    const savedClient = await this.clientsRepository.save(client);

    if (createClientDto.contacts && createClientDto.contacts.length > 0) {
      const contacts = createClientDto.contacts.map((contact) =>
        this.contactsRepository.create({ ...contact, client: savedClient }),
      );
      savedClient.contacts = await this.contactsRepository.save(contacts);
    }

      return this.clientsRepository.findOneOrFail({
        where: { id: savedClient.id },
        relations: ['contacts'],
      });
  }

  async findAll(): Promise<Client[]> {
    return this.clientsRepository.find({
      where: { status: ClientStatus.ACTIVE },
      relations: ['contacts'],
    });
  }

  async findById(id: string): Promise<Client> {
    const client = await this.clientsRepository.findOne({
      where: { id, status: ClientStatus.ACTIVE },
      relations: ['contacts', 'projects'],
    });

    if (!client) {
      throw new NotFoundException('Client not found');
    }

    return client;
  }

  async update(id: string, updateClientDto: UpdateClientDto): Promise<Client> {
    const client = await this.findById(id);

    // Validar cambio de estado a "Baja"
    if (
      updateClientDto.status === ClientStatus.INACTIVE &&
      client.status === ClientStatus.ACTIVE
    ) {
      const projectCount = await this.projectsRepository.count({
        where: { client: { id } },
      });

      if (projectCount > 0) {
        throw new ConflictException(
          'Cannot deactivate client with active projects',
        );
      }
    }

    if (updateClientDto.name) {
      client.name = updateClientDto.name;
    }

    if (updateClientDto.status) {
      client.status = updateClientDto.status;
    }

    const updatedClient = await this.clientsRepository.save(client);

    // Actualizar contactos si se proporcionan
    if (updateClientDto.contacts && updateClientDto.contacts.length > 0) {
      await this.contactsRepository.delete({ client: { id } });
      const contacts = updateClientDto.contacts.map((contact) =>
        this.contactsRepository.create({ ...contact, client: updatedClient }),
      );
      updatedClient.contacts = await this.contactsRepository.save(contacts);
    }

    return updatedClient;
  }

  async remove(id: string): Promise<void> {
    const client = await this.findById(id);

    const projectCount = await this.projectsRepository.count({
      where: { client: { id } },
    });

    if (projectCount > 0) {
      throw new ConflictException(
        'Cannot delete client with associated projects',
      );
    }

    await this.clientsRepository.remove(client);
  }
}
