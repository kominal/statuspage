import { Routes } from '@angular/router';
import { ChecksPage } from '@pages/checks/checks.page';
import { GroupsPage } from '@pages/groups/groups.page';
import { NotFoundPage } from '@pages/not-found/not-found.page';
import { ProjectsPage } from '@pages/projects/projects.page';
import { Shell } from '@shells/shell/shell';

// Titles are translation keys (TranslateTitleStrategy).
export const routes: Routes = [
  {
    path: '',
    component: Shell,
    children: [
      { path: '', component: GroupsPage, title: 'title.groups' },
      { path: ':groupSlug', component: ProjectsPage, title: 'title.projects' },
      { path: ':groupSlug/:projectSlug', component: ChecksPage, title: 'title.checks' },
      { path: '**', component: NotFoundPage, title: 'title.notFound' },
    ],
  },
];
