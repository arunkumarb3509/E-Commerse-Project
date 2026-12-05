import { HttpEventType } from '@angular/common/http';
import { Component, ElementRef, OnDestroy, OnInit, QueryList, ViewChildren } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { CategoryService } from 'src/Services/category.service';
import { ProductService } from 'src/Services/product.service';

@Component({
  selector: 'app-product-images',
  templateUrl: './product-images.component.html',
  styleUrls: ['./product-images.component.scss']
})
export class ProductImagesComponent implements OnInit, OnDestroy {
  @ViewChildren('fileInput') fileInputs!: QueryList<ElementRef<HTMLInputElement>>;
  private destroy$ = new Subject<void>();

  productImageForm: FormGroup;
  selectedFiles: (File | null)[] = [null, null, null, null, null];
  previewUrls: (string | null)[] = [null, null, null, null, null];
  fileErrors: (string | null)[] = [null, null, null, null, null];

  selectedProduct: any = null;
  selectedImage: string = '';
  noImagesFound: boolean = true;
  id: number = 0;
  mainImage: string = '../../../assets/Images/No-Image.png';
  isLoading: boolean = false;
  isUploading: boolean = false;
  uploadProgress: number = 0;
  loadError: string = '';

  private readonly allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  private readonly maxFileBytes = 5 * 1024 * 1024;
  private readonly imageBaseUrl = 'http://localhost:5000';

  imageNames = Array.from({ length: 5 }, (_, i) => `Image_Name${i + 1}`);
  imageFiles = Array.from({ length: 5 }, (_, i) => `Image${i + 1}`);

  constructor(
    private fb: FormBuilder,
    private toastr: ToastrService,
    public productService: ProductService,
    public categoryService: CategoryService,
    private router: Router,
    private route: ActivatedRoute,
    private spinner: NgxSpinnerService
  ) {
    this.productImageForm = this.fb.group(
      this.imageNames.reduce(
        (acc, name) => ({ ...acc, [name]: [''] }),
        {}
      )
    );
  }

  ngOnInit(): void {
    const routeId = Number(this.route.snapshot.paramMap.get('id'));
    if (routeId > 0) {
      this.productService.productId.next(routeId);
    }

    this.productService.productId
      .pipe(takeUntil(this.destroy$))
      .subscribe((id) => {
        this.id = Number(id) || 0;
        if (this.id > 0) {
          this.loadProductDetails(this.id);
        } else {
          this.loadError = 'No product selected. Please choose a product from View Products first.';
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadProductDetails(id: number): void {
    if (!id || id <= 0) return;

    this.isLoading = true;
    this.loadError = '';
    this.spinner.show();

    this.productService.getProductById(id).subscribe({
      next: (res) => {
        this.spinner.hide();
        this.isLoading = false;
        const product = res?.data ?? res;
        this.selectedProduct = product;

        const imgs = product?.productImages || [];
        if (imgs.length > 0) {
          this.mainImage = this.resolveImageSrc(imgs[0]);
          this.selectedImage = this.mainImage;
          this.noImagesFound = false;
        } else {
          this.noImagesFound = true;
          this.mainImage = '../../../assets/Images/No-Image.png';
          this.selectedImage = '';
        }
      },
      error: (error) => {
        this.spinner.hide();
        this.isLoading = false;
        console.error('Error fetching product:', error);
        this.loadError = error?.error?.message || 'Failed to load product details.';
        this.toastr.error(this.loadError);
      }
    });
  }

  resolveImageSrc(image: any): string {
    if (!image) return '../../../assets/Images/No-Image.png';
    const raw = image.images;
    if (typeof raw === 'string' && raw.length > 0) {
      return raw.startsWith('data:image/') ? raw : `data:image/jpeg;base64,${raw}`;
    }
    if (raw?.type === 'Buffer' && Array.isArray(raw.data) && raw.data.length > 0) {
      let binary = '';
      for (let i = 0; i < raw.data.length; i += 8192) {
        binary += String.fromCharCode(...raw.data.slice(i, i + 8192));
      }
      return `data:image/jpeg;base64,${btoa(binary)}`;
    }
    if (image.imageUrl) {
      return image.imageUrl.startsWith('http')
        ? image.imageUrl
        : `${this.imageBaseUrl}${image.imageUrl.startsWith('/') ? '' : '/'}${image.imageUrl}`;
    }
    return '../../../assets/Images/No-Image.png';
  }

  onFileSelected(event: Event, index: number): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0] || null;

    this.fileErrors[index] = null;

    if (!file) {
      this.selectedFiles[index] = null;
      this.previewUrls[index] = null;
      return;
    }

    if (!this.allowedMimeTypes.includes(file.type)) {
      this.fileErrors[index] = 'Invalid file type. Allowed: JPG, JPEG, PNG, WEBP.';
      this.selectedFiles[index] = null;
      this.previewUrls[index] = null;
      input.value = '';
      this.toastr.error(this.fileErrors[index]!);
      return;
    }

    if (file.size > this.maxFileBytes) {
      this.fileErrors[index] = 'File exceeds maximum 5 MB limit.';
      this.selectedFiles[index] = null;
      this.previewUrls[index] = null;
      input.value = '';
      this.toastr.error(this.fileErrors[index]!);
      return;
    }

    this.selectedFiles[index] = file;

    const reader = new FileReader();
    reader.onload = () => {
      this.previewUrls[index] = reader.result as string;
    };
    reader.readAsDataURL(file);
  }

  clearSlot(index: number): void {
    this.selectedFiles[index] = null;
    this.previewUrls[index] = null;
    this.fileErrors[index] = null;
    const ctrlName = this.imageNames[index];
    this.productImageForm.get(ctrlName)?.setValue('');
    const el = this.fileInputs?.toArray()?.[index]?.nativeElement;
    if (el) el.value = '';
  }

  isFormValid(): boolean {
    if (this.isUploading || this.id <= 0) return false;
    return this.selectedFiles.some((f) => f !== null);
  }

  onSubmit(): void {
    if (this.isUploading) return;

    if (!this.id || this.id <= 0) {
      this.toastr.error('Product ID is missing.');
      return;
    }

    const hasFile = this.selectedFiles.some((f) => f !== null);
    if (!hasFile) {
      this.toastr.error('Please select at least one valid product image to upload.');
      return;
    }

    const payload = new FormData();
    payload.append('productId', String(this.id));
    payload.append('userId', localStorage.getItem('userId') || '');

    this.selectedFiles.forEach((file, index) => {
      if (file) {
        const title = (this.productImageForm.get(this.imageNames[index])?.value || '').trim() || file.name;
        payload.append(`Image_Title${index + 1}`, title);
        payload.append(`Image${index + 1}`, file, file.name);
      }
    });

    this.isUploading = true;
    this.uploadProgress = 0;
    this.spinner.show();

    this.productService.uploadProductImageWithProgress(this.id, payload).subscribe({
      next: (event: any) => {
        if (event.type === HttpEventType.UploadProgress && event.total) {
          this.uploadProgress = Math.round((100 * event.loaded) / event.total);
        } else if (event.type === HttpEventType.Response) {
          this.spinner.hide();
          this.isUploading = false;
          this.uploadProgress = 100;
          const response = event.body;
          if (response?.savedImages?.length) {
            this.toastr.success(`${response.savedImages.length} image(s) uploaded successfully!`);
            this.productImageForm.reset();
            this.selectedFiles = [null, null, null, null, null];
            this.previewUrls = [null, null, null, null, null];
            this.fileInputs?.forEach((ref) => {
              if (ref?.nativeElement) ref.nativeElement.value = '';
            });
            this.loadProductDetails(this.id);
          } else {
            this.toastr.error(response?.message || 'Error uploading product image');
          }
        }
      },
      error: (error) => {
        this.spinner.hide();
        this.isUploading = false;
        this.uploadProgress = 0;
        console.error('Error uploading product image', error);
        this.toastr.error(error?.error?.message || 'Server error while uploading images.');
      }
    });
  }

  changeMainImage(imagePath: string): void {
    this.mainImage = imagePath;
    this.selectedImage = imagePath;
  }
}
