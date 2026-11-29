import { inject, Injectable } from '@angular/core';
import { User } from './models';
import { catchError, from, map, Observable, of, throwError } from 'rxjs';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  DocumentData,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { FIRESTORE } from '../shared/config';

@Injectable({
  providedIn: 'root',
})
export class UserService {
  firestore = inject(FIRESTORE);

  createUserProfile(
    uid: string,
    profile: {
      name: string;
      handle: string;
      description: string;
      email: string;
    },
  ): Promise<void> {
    const userRef = doc(this.firestore, `users/${uid}`);
    return setDoc(userRef, {
      ...profile,
      createdAt: new Date().toISOString(),
    });
  }

  async getUserProfileById(uid: string): Promise<User | null> {
    const userRef = doc(this.firestore, `users/${uid}`);
    return getDoc(userRef).then((docSnap) => {
      if (docSnap.exists()) {
        return this.toUser(docSnap.id, docSnap.data());
      }
      return null;
    });
  }

  getUsers(): Observable<User[]> {
    const usersCollection = collection(this.firestore, 'users');

    return from(getDocs(usersCollection)).pipe(
      map((users) =>
        users.docs.map((user) => this.toUser(user.id || '', user.data())),
      ),
      catchError((error) => {
        console.error('Error fetching Firestore data: ', error);
        return of([] as User[]);
      }),
    );
  }

  updateUserProfile(
    uid: string,
    updates: {
      name?: string;
      handle?: string;
      description?: string;
      image?: string;
    },
  ): Observable<void> {
    const userRef = doc(this.firestore, `users/${uid}`);
    return from(
      updateDoc(userRef, {
        ...updates,
        updatedAt: new Date().toISOString(),
      }).catch((error) => {
        console.error('Error updating user profile:', error);
        throw error;
      }),
    );
  }

  getUserById(id: string): Observable<User> {
    const userRef = doc(this.firestore, `users/${id}`);
    return from(getDoc(userRef)).pipe(
      map((docSnap) => {
        if (docSnap.exists()) {
          return this.toUser(docSnap.id, docSnap.data());
        }
        throw new Error(`No user found with id: ${id}`);
      }),
      catchError((error) => {
        console.error(`Error fetching user with id ${id}:`, error);
        return throwError(() => new Error(`No user found with id: ${id}`));
      }),
    );
  }

  private toUser(id: string, data: DocumentData): User {
    return {
      id,
      email: data['email'] || '',
      image: data['image'] || '',
      handle: data['handle'] || '',
      name: data['name'] || '',
      description: data['description'] || '',
      posts: data['posts'] || [],
      following: data['following'] || [],
      favorites: data['favorites'] || [],
      followers: data['followers'] || [],
      tags: data['tags'] || [],
      followerCount: data['followerCount'],
      followingCount: data['followingCount'],
      postCount: data['postCount'],
    };
  }
}
