import { changeFolders } from '../../.shared/lib/triage.ts';

process.stdout.write(JSON.stringify({ change_folders: JSON.stringify(changeFolders()) }));
