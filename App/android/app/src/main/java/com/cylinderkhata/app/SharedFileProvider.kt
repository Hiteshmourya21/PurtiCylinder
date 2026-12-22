package com.cylinderkhata.app

import androidx.core.content.FileProvider

/** Its own class, because the manifest can't list the same provider class twice and libraries use FileProvider too. */
class SharedFileProvider : FileProvider()
