import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

@Injectable()
export class BrandIdPipe implements PipeTransform {
  transform(value: unknown): string {
    if (typeof value !== 'string') {
      throw new BadRequestException('x-brand-id header is required');
    }

    const brandId = value.trim();

    if (!/^[a-zA-Z0-9_-]{2,64}$/.test(brandId)) {
      throw new BadRequestException('x-brand-id header is invalid');
    }

    return brandId;
  }
}
