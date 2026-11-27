import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Header } from '@components/header/header';

@Component({
  selector: 'app-shell',
  imports: [Header, RouterOutlet],
  templateUrl: './shell.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { class: 'flex flex-col h-full overflow-auto' },
})
export class Shell {}
