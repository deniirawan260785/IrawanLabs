@echo off
title Irawan Labs - Clasp Auto Push & Smart Deploy Watcher
cd /d "%~dp0"
node auto-deploy.js --watch
pause
