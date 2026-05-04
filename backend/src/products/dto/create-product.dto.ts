import { Type } from 'class-transformer';
import {
    IsArray,
    IsBoolean,
    IsInt,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    Min,
    ValidateNested,
} from 'class-validator';

// ─── Вложенные DTO ────────────────────────────────────────────────────────────

/** Одна характеристика товара по EAV-схеме (через известный attributeId) */
export class ProductAttributeDto {
    @IsInt({ message: 'attributeId должен быть числом' })
    attributeId: number;

    @IsString()
    @IsNotEmpty({ message: 'Значение атрибута не может быть пустым' })
    value: string;
}

/**
 * Характеристика по «названию» — для удобных клиентов (десктоп-админка),
 * которые не хотят знать про attributeId. Бэкенд найдёт или создаст
 * Attribute по name и привяжет его к категории товара.
 */
export class ProductCharacteristicDto {
    @IsString()
    @IsNotEmpty({ message: 'Название характеристики не может быть пустым' })
    name: string;

    @IsString()
    @IsNotEmpty({ message: 'Значение характеристики не может быть пустым' })
    value: string;

    @IsOptional()
    @IsString()
    unit?: string;
}

/** Одно изображение товара */
export class ProductImageDto {
    @IsString()
    @IsNotEmpty({ message: 'URL изображения не может быть пустым' })
    url: string;

    @IsOptional()
    @IsBoolean()
    isMain?: boolean;

    @IsOptional()
    @IsInt()
    @Min(0)
    sortOrder?: number;
}

// ─── Основной DTO ─────────────────────────────────────────────────────────────

export class CreateProductDto {
    @IsInt({ message: 'categoryId должен быть числом' })
    categoryId: number;

    @IsString()
    @IsNotEmpty({ message: 'Название товара не может быть пустым' })
    name: string;

    @IsOptional()
    @IsString()
    description?: string;

    @IsNumber({}, { message: 'Цена должна быть числом' })
    @Min(0, { message: 'Цена не может быть отрицательной' })
    price: number;

    @IsOptional()
    @IsInt()
    @Min(0)
    stockQuantity?: number;

    @IsString()
    @IsNotEmpty({ message: 'Артикул (SKU) обязателен' })
    sku: string;

    @IsOptional()
    @IsNumber({}, { message: 'Старая цена должна быть числом' })
    @Min(0)
    oldPrice?: number;

    @IsOptional()
    @IsNumber({}, { message: 'Закупочная цена должна быть числом' })
    @Min(0)
    costPrice?: number;

    @IsOptional()
    @IsInt()
    @Min(0)
    minStockLevel?: number;

    @IsOptional()
    @IsString()
    supplier?: string;

    /**
     * @deprecated Для обратной совместимости. Заполняется автоматически
     * сервисом из `images` (берётся URL картинки с isMain:true).
     * Клиенты могут продолжать передавать его, если не используют галерею.
     */
    @IsOptional()
    @IsString()
    imageUrl?: string;

    /**
     * Галерея изображений. Поддерживается два формата (для backward compat):
     *  - объекты: `[{ url, isMain?, sortOrder? }]` — рекомендуемый
     *  - строки:  `["url1", "url2"]` — устаревший, обрабатывается сервисом
     *
     * Валидация на уровне DTO применяется только к объектному формату.
     * Преобразование строк → объекты происходит в сервисе.
     */
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ProductImageDto)
    images?: Array<ProductImageDto | string>;

    /** Характеристики через известный attributeId (используется веб-админкой) */
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ProductAttributeDto)
    attributes?: ProductAttributeDto[];

    /**
     * Характеристики по имени — для десктоп-клиента, который не хочет
     * управлять справочником атрибутов. Сервис сам найдёт/создаст Attribute
     * и свяжет его с категорией товара.
     *
     * Если переданы и `attributes`, и `characteristics`, они объединяются;
     * при дубликате по attributeId побеждает запись из `attributes`.
     */
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ProductCharacteristicDto)
    characteristics?: ProductCharacteristicDto[];

    @IsOptional()
    @IsBoolean()
    isActive?: boolean;
}
