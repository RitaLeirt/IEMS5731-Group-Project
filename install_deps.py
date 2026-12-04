import os
import subprocess

env = {
    'HOME': os.path.expanduser('~'),
    'PATH': '/usr/local/bin:/usr/bin:/bin:/opt/homebrew/bin',
    'npm_config_registry': 'https://registry.npmjs.org/',
}
cmd = ['npm', 'install', '--no-audit', '--no-fund']
subprocess.run(cmd, cwd=os.path.dirname(os.path.abspath(__file__)), env=env, check=True)
