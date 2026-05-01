import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PageQueryDto, SortOrder } from './page-query.dto';

describe('PageQueryDto', () => {
  it('aplica defaults page=1 limit=20 order=ASC cuando no se envía nada', async () => {
    const dto = plainToInstance(PageQueryDto, {});
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
    expect(dto.page).toBe(1);
    expect(dto.limit).toBe(20);
    expect(dto.order).toBe(SortOrder.ASC);
  });

  it('rechaza limit > 100', async () => {
    const dto = plainToInstance(PageQueryDto, { limit: 500 });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('limit');
  });

  it('rechaza order que no sea ASC/DESC', async () => {
    const dto = plainToInstance(PageQueryDto, { order: 'BANANA' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('order');
  });

  it('rechaza page < 1', async () => {
    const dto = plainToInstance(PageQueryDto, { page: 0 });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});
