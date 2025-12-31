import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TranslationService } from '../../../../services/translation/translation.service';
import { ComplementaryTaskUpdateViewModel } from './complementary-task-update.view-model';

@Component({
  selector: 'app-complementary-task-update',
  standalone: true,
  imports: [CommonModule, FormsModule],
  providers: [ComplementaryTaskUpdateViewModel],
  templateUrl: './complementary-task-update.component.html',
  styleUrl: './complementary-task-update.component.css'
})
export class ComplementaryTaskUpdateComponent implements OnInit {
  readonly vm = inject(ComplementaryTaskUpdateViewModel);
  readonly t = inject(TranslationService);
  private route = inject(ActivatedRoute);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.vm.init(id);
    }
  }

  // Expose task for template
  task() {
    return this.vm.task();
  }
}

