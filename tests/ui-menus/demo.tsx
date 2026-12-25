/** Les vrais menus, avec un faux réseau : /tests/ui-menus/demo.html?net=online|offline|guest|empty (vite en développement). */
import { render } from 'preact';
import '../../src/ui/theme/index.css';
import { App } from '../../src/ui/app.tsx';
import { useNetFactory } from '../../src/ui/menus/flow.ts';
import { fakeNet, type Scenario } from './fake-net.ts';

const scenario = (new URLSearchParams(location.search).get('net') ?? 'online') as Scenario;
useNetFactory(async () => fakeNet(scenario));
render(<App />, document.getElementById('app')!);
