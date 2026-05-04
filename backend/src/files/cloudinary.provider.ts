import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';

export const CloudinaryProvider = {
    provide: 'CLOUDINARY',
    inject: [ConfigService],
    useFactory: (configService: ConfigService) => {
        const cloudinaryUrl = configService.get<string>('CLOUDINARY_URL') || process.env.CLOUDINARY_URL;
        
        // Если URL есть, парсим его и настраиваем Cloudinary явно
        if (cloudinaryUrl && cloudinaryUrl.startsWith('cloudinary://')) {
            const uriWithoutScheme = cloudinaryUrl.replace('cloudinary://', '');
            const [credentials, cloudName] = uriWithoutScheme.split('@');
            if (credentials && cloudName) {
                const [apiKey, apiSecret] = credentials.split(':');
                cloudinary.config({
                    cloud_name: cloudName,
                    api_key: apiKey,
                    api_secret: apiSecret,
                });
            }
        }
        
        return cloudinary;
    },
};
