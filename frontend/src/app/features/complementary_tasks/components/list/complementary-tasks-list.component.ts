import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ComplementaryTasksListViewModel } from './complementary-tasks-list.view-model';

/**
 * Component for listing and managing complementary tasks
 */
@Component({
  selector: 'app-complementary-tasks-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  providers: [ComplementaryTasksListViewModel],
  templateUrl: './complementary-tasks-list.component.html',
  styleUrls: ['./complementary-tasks-list.component.css']
})
export class ComplementaryTasksListComponent implements OnInit {
  readonly vm = inject(ComplementaryTasksListViewModel);

  ngOnInit(): void {
    this.vm.init();
  }
}

